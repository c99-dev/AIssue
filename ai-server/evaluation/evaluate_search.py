"""이슈로 검색했을 때 실제로 고친 코드가 나오는지, 후보를 몇 개까지 임베딩해야 하는지 잰다.

실행: python -m evaluation.evaluate_search small --candidates  낱말 후보만 잰다(API를 부르지 않는다)
      python -m evaluation.evaluate_search small --estimate    새로 임베딩할 분량을 확인한다
      python -m evaluation.evaluate_search small               후보 수마다 검색 결과 상위 5개를 잰다

세트는 small과 large가 있다. (build_dataset.py) 이슈마다 PR이 고치기 전 커밋의 코드를
검색하므로 정답이 코드에 섞이지 않는다.
"""

import argparse
import json
from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from dataclasses import replace
from datetime import date
from functools import partial
from pathlib import Path

from dotenv import load_dotenv

from app.core.config import Config
from app.generation.code_tools import SEARCH_RESULTS
from app.generation.issue_analyzer import find_code, search_query
from app.search.code_search import CodeSearch
from app.search.embedder import CodeEmbedder
from app.search.vector_store import VectorStore
from app.source.code_snapshot import CodeSnapshot
from evaluation.cached_gemini import TASK, CachedGemini
from evaluation.cases import Case, SnapshotBuilder, load_cases, load_changes, select
from evaluation.judging import changes_of, judge_chunks, summarize

CANDIDATES = (30, 50, 100, 200)
ALL = 1_000_000


def measure_candidates(cases, patches, config, cache) -> dict[str, list[dict]]:
    """검색 결과는 후보에서만 고르므로 이 값이 검색이 낼 수 있는 가장 좋은 결과다.

    API를 부르지 않아 시간은 대부분 코드를 나누는 데 든다. 저장소마다 프로세스를 따로 쓴다.
    """
    by_repository = defaultdict(list)
    for case in cases:
        by_repository[case.repository].append((case, patches[case.id]))
    results = defaultdict(list)
    with ProcessPoolExecutor(max_workers=3) as executor:
        run = partial(_judge_candidates, config, cache)
        for judged in executor.map(run, by_repository.values()):
            for size, item in judged:
                results[f"후보 {size}개"].append(item)
    return results


def _judge_candidates(config, cache, items) -> list[tuple[int, dict]]:
    builder = SnapshotBuilder(config, cache)
    judged = []
    for case, patches in items:
        snapshot = builder.build(case)
        changes = changes_of(snapshot, patches)
        chunks = _by_keyword(snapshot, case, case.issue.short_body, max(CANDIDATES))
        judged += [(size, judge_chunks(chunks[:size], changes)) for size in CANDIDATES]
    return judged


def measure_search(cases, builder, patches, config, gemini) -> dict[str, list[dict]]:
    results = defaultdict(list)
    embedder = CodeEmbedder(gemini, config, VectorStore(Path(":memory:"), ALL))
    for case in cases:
        snapshot = builder.build(case)
        changes = changes_of(snapshot, patches[case.id])
        query = search_query(gemini, case.issue, TASK)
        keywords = f"{case.issue.short_body}\n{query}"
        chunks = _by_keyword(snapshot, case, keywords, SEARCH_RESULTS)
        results["낱말만"].append(judge_chunks(chunks, changes))
        for size in (*CANDIDATES, ALL):
            search = CodeSearch(replace(config, search_candidates=size), embedder)
            chunks = find_code(search, snapshot, case.issue, query, TASK)
            name = "전부" if size == ALL else f"후보 {size}개"
            results[name].append(judge_chunks(chunks, changes))
    return results


def _by_keyword(snapshot: CodeSnapshot, case: Case, keywords: str, limit: int) -> list:
    found = snapshot.main_keywords.search(keywords, limit, emphasis=case.issue.title)
    return [snapshot.main_chunks[index] for index in found]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("dataset", choices=("small", "large"))
    parser.add_argument("--candidates", action="store_true")
    parser.add_argument("--estimate", action="store_true")
    options = parser.parse_args()

    load_dotenv()
    config = replace(Config.from_env(), gemini_max_attempts=8)
    cache = config.data_dir / "evaluation"
    cache.mkdir(parents=True, exist_ok=True)
    cases = load_cases(cache, options.dataset)
    if not options.candidates:
        cases = select(cases)
    patches = load_changes(cache, cases)
    builder = SnapshotBuilder(config, cache)

    if options.candidates:
        results = measure_candidates(cases, patches, config, cache)
    else:
        gemini = CachedGemini(config, cache / "gemini.db", offline=options.estimate)
        results = measure_search(cases, builder, patches, config, gemini)
        if options.estimate:
            print(gemini.describe_missing())
            return
    summary = {name: summarize(items) for name, items in results.items()}
    for name, values in summary.items():
        print(f"{name}: {values}")
    _save(options, config, summary)


def _save(options, config: Config, summary: dict) -> None:
    path = Path(__file__).with_name("search_results.json")
    results = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    kind = "candidates" if options.candidates else "top_5"
    results[f"{options.dataset}_{kind}"] = {
        "measured_at": date.today().isoformat(),
        "embedding_model": None if options.candidates else config.embedding_model,
        "summary": summary,
    }
    path.write_text(
        json.dumps(results, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
