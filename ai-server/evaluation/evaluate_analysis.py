"""이슈 분석이 실제로 고친 파일과 줄을 짚는지, 수정안이 원본에 적용되는지 잰다.

실행: python -m evaluation.evaluate_analysis --estimate   새로 부를 분량만 확인한다
      python -m evaluation.evaluate_analysis              측정하고 결과를 저장한다

도구를 쓰는 대화는 부를 때마다 비용이 들어 저장소마다 최근 문항 몇 개만 쓴다. 이미 잰
문항은 건너뛰므로 다시 재려면 analysis_results.json을 지운다. 여기서 저장한 수정안은
점검하기 전의 초안이다. 점검은 evaluate_review.py가, 수정안이 이슈를 정말 고치는지는
run_pr_tests.py가 확인한다.
"""

import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from datetime import date
from pathlib import Path
from statistics import mean

from dotenv import load_dotenv

from app.core.config import Config
from app.core.exceptions import GenerationError
from app.generation.change_review import Review
from app.generation.issue_analyzer import IssueAnalyzer, find_code, search_query
from app.search.code_search import CodeSearch
from app.search.embedder import CodeEmbedder
from app.search.vector_store import VectorStore
from app.source.code_snapshot import CodeSnapshot
from app.usage.pricing import cost_usd
from evaluation.cached_gemini import TASK, CachedGemini
from evaluation.cases import Case, SnapshotBuilder, load_cases, load_changes, select
from evaluation.judging import changes_of, judge, judge_chunks, summarize

RESULTS = Path(__file__).with_name("analysis_results.json")


@dataclass
class CaseUsage:
    """문항 하나를 분석하는 데 쓴 호출의 합계. UsageStore 대신 쓴다."""

    calls: int = 0
    cost_usd: float = 0
    seconds: float = 0

    def record(self, task, model, usage, *, seconds, is_success):
        self.calls += 1
        self.cost_usd += cost_usd(model, usage) or 0
        self.seconds += seconds


class NoReview:
    """점검은 evaluate_review.py가 따로 재므로 초안을 그대로 돌려준다."""

    def review(self, tools, issue, approach, draft):
        yield from ()
        return Review(draft, approach)


class Evaluator:
    def __init__(self, config: Config, gemini: CachedGemini):
        self._config = config
        self._gemini = gemini
        self._vectors = VectorStore(Path(":memory:"), limit=1_000_000)

    def search(self, case: Case, snapshot: CodeSnapshot) -> list:
        """AI에게 처음 보여 주는 코드. 분석할 때와 같은 문장으로 찾는다."""
        query = search_query(self._gemini, case.issue, TASK)
        return find_code(self._search(self._gemini), snapshot, case.issue, query, TASK)

    def analyze(self, case: Case, snapshot: CodeSnapshot) -> tuple[dict, CaseUsage]:
        usage = CaseUsage()
        gemini = self._gemini.with_usage(usage)
        # 스냅샷을 직접 넘기므로 저장소를 내려받는 부분은 쓰지 않는다.
        analyzer = IssueAnalyzer(gemini, None, self._search(gemini), NoReview())
        try:
            events = analyzer.analyze_snapshot(snapshot, case.issue, allow_changes=True)
            *_, done = events
            return done["analysis"], usage
        except GenerationError as error:
            print(f"{case.id}: {error.message}", flush=True)
            empty = {"files": [], "snippets": [], "changes": [], "steps": []}
            return {**empty, "change_status": "failed"}, usage

    def measure(self, case: Case, snapshot: CodeSnapshot, patches: dict) -> dict:
        changes = changes_of(snapshot, patches)
        found = self.search(case, snapshot)
        analysis, usage = self.analyze(case, snapshot)
        files = [item["path"] for item in analysis["files"]]
        result = {
            "search": judge_chunks(found, changes),
            "analysis": judge(files, analysis["snippets"], changes)
            | {
                "change_status": analysis["change_status"],
                "steps": len(analysis["steps"]),
                "calls": usage.calls,
                "cost_usd": round(usage.cost_usd, 6),
                "seconds": round(usage.seconds, 1),
            },
            "changes": {item["path"]: item["diff"] for item in analysis["changes"]},
        }
        print(case.id, json.dumps(result["analysis"]), flush=True)
        return result

    def _search(self, gemini: CachedGemini) -> CodeSearch:
        embedder = CodeEmbedder(gemini, self._config, self._vectors)
        return CodeSearch(self._config, embedder)


def summarize_results(results: dict[str, dict]) -> dict:
    analyses = [result["analysis"] for result in results.values()]
    statuses = [analysis["change_status"] for analysis in analyses]
    return {
        "search": summarize([result["search"] for result in results.values()]),
        "analysis": summarize(analyses)
        | {
            name: round(mean(analysis[name] for analysis in analyses), digits)
            for name, digits in (("steps", 1), ("cost_usd", 5), ("seconds", 1))
        }
        | {
            "changes_applied": statuses.count("applied"),
            "changes_failed": statuses.count("failed"),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--estimate", action="store_true")
    options = parser.parse_args()

    load_dotenv()
    config = replace(Config.from_env(), gemini_max_attempts=8)
    cache = config.data_dir / "evaluation"
    cache.mkdir(parents=True, exist_ok=True)
    saved = json.loads(RESULTS.read_text(encoding="utf-8")) if RESULTS.exists() else {}
    results = saved.get("results", {})
    cases = [
        case for case in select(load_cases(cache, "small")) if case.id not in results
    ]
    patches = load_changes(cache, cases)
    builder = SnapshotBuilder(config, cache)
    gemini = CachedGemini(config, cache / "gemini.db", offline=options.estimate)
    evaluator = Evaluator(config, gemini)

    snapshots = [builder.build(case) for case in cases]
    if options.estimate:
        for case, snapshot in zip(cases, snapshots, strict=True):
            evaluator.search(case, snapshot)
        print(f"분석할 문항 {len(cases)}개. 그 밖에 {gemini.describe_missing()}")
        return

    def run(case: Case, snapshot: CodeSnapshot) -> tuple[str, dict]:
        return case.id, evaluator.measure(case, snapshot, patches[case.id])

    with ThreadPoolExecutor(max_workers=4) as executor:
        for case_id, result in executor.map(run, cases, snapshots):
            results[case_id] = result
            _save(config, results)
    for name, values in summarize_results(results).items():
        print(f"{name}: {values}")


def _save(config: Config, results: dict) -> None:
    result = {
        "measured_at": date.today().isoformat(),
        "llm_model": config.llm_model,
        "thinking_level": config.thinking_level,
        "embedding_model": config.embedding_model,
        "summary": summarize_results(results),
        "results": results,
    }
    RESULTS.write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
