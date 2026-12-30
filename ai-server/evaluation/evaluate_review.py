"""수정안을 점검하면 무엇이 달라지는지 잰다.

실행: python -m evaluation.evaluate_review --estimate   보낼 분량만 확인한다
      python -m evaluation.evaluate_review              점검하고 결과를 저장한다

analysis_results.json에 있는 수정안을 그대로 점검하므로 같은 초안에서 점검 전후를 비교할
수 있다. PR의 테스트로 채점할 수 있는 문항만 쓰고, 채점은 run_pr_tests.py가 한다. 해결
방향의 글은 저장해 두지 않아 서비스와 달리 비우고 점검한다. 이미 잰 문항은 건너뛴다.
"""

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import date
from pathlib import Path
from statistics import mean

from dotenv import load_dotenv

from app.core.config import Config
from app.generation.change_review import ChangeReviewer, review_prompt
from app.generation.code_changes import FileChange, apply_changes
from app.generation.code_tools import CodeTools
from app.search.code_search import CodeSearch
from app.source.code_snapshot import CodeSnapshot
from evaluation import evaluate_analysis, run_pr_tests
from evaluation.cached_gemini import TASK, CachedGemini
from evaluation.cases import Case, SnapshotBuilder, load_cases, select

RESULTS = run_pr_tests.REVIEWS


def to_changes(diffs: dict[str, str]) -> list[dict]:
    """저장해 둔 diff를 모델이 내는 수정의 모양으로 되돌린다."""
    changes = []
    for path, diff in diffs.items():
        for hunk in re.split(r"^@@ .*\n", diff, flags=re.MULTILINE)[1:]:
            lines = [line for line in hunk.splitlines(keepends=True) if line[0] != "\\"]
            old, new = (
                "".join(line[1:] for line in lines if line[0] in signs)
                for signs in (" -", " +")
            )
            changes.append({"path": path, "old_code": old, "new_code": new})
    return changes


def review(
    config: Config, gemini: CachedGemini, case: Case, tools: CodeTools, draft: list
) -> dict:
    usage = evaluate_analysis.CaseUsage()
    reviewer = ChangeReviewer(config, gemini.with_usage(usage))
    events = reviewer.review(tools, case.issue, "", draft)
    while True:
        try:
            next(events)
        except StopIteration as stop:
            changes: list[FileChange] = stop.value.changes
            break
    result = {
        "status": "kept" if changes == draft else "revised" if changes else "dropped",
        "problem": next(
            step["target"] for step in tools.steps if step["type"] == "review"
        ),
        "changes": {change.path: change.diff for change in changes},
        "calls": usage.calls,
        "cost_usd": round(usage.cost_usd, 6),
        "seconds": round(usage.seconds, 1),
    }
    print(case.id, result["status"], result["cost_usd"], flush=True)
    return result


def summarize(results: dict[str, dict]) -> dict:
    statuses = [result["status"] for result in results.values()]
    return {
        "cases": len(results),
        **{name: statuses.count(name) for name in ("kept", "revised", "dropped")},
        "cost_usd": round(mean(item["cost_usd"] for item in results.values()), 5),
        "seconds": round(mean(item["seconds"] for item in results.values()), 1),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--estimate", action="store_true")
    options = parser.parse_args()

    load_dotenv()
    config = replace(Config.from_env(), gemini_max_attempts=8)
    cache = config.data_dir / "evaluation"
    drafts = run_pr_tests.load_results(evaluate_analysis.RESULTS)
    tested = run_pr_tests.load_results(run_pr_tests.RESULTS)
    results = run_pr_tests.load_results(RESULTS)
    cases = [
        case
        for case in select(load_cases(cache, "small"))
        if tested[case.id]["status"] == "valid"
        and drafts[case.id]["changes"]
        and case.id not in results
    ]
    builder = SnapshotBuilder(config, cache)
    # 점검은 낱말로만 찾으므로 임베딩을 쓰지 않는다.
    search = CodeSearch(config, embedder=None)

    def prepare(case: Case) -> tuple[Case, CodeTools, list[FileChange]]:
        snapshot: CodeSnapshot = builder.build(case)
        draft = apply_changes(snapshot, to_changes(drafts[case.id]["changes"]))
        return case, CodeTools(search, snapshot, TASK), draft

    prepared = [prepare(case) for case in cases]
    if options.estimate:
        sizes = [
            len(review_prompt(tools, case.issue, "", draft, []))
            for case, tools, draft in prepared
        ]
        print(f"점검할 문항 {len(cases)}개, 보낼 글 {sum(sizes):,}자")
        return

    gemini = CachedGemini(config, cache / "gemini.db", offline=False)
    with ThreadPoolExecutor(max_workers=4) as executor:
        reviews = executor.map(
            lambda item: (item[0].id, review(config, gemini, *item)), prepared
        )
        for case_id, result in reviews:
            results[case_id] = result
            _save(config, results)
    print(summarize(results))


def _save(config: Config, results: dict) -> None:
    result = {
        "measured_at": date.today().isoformat(),
        "llm_model": config.llm_model,
        "thinking_level": config.review_thinking_level,
        "summary": summarize(results),
        "results": results,
    }
    Path(RESULTS).write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
