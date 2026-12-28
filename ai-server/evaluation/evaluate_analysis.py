"""이슈 분석이 실제로 고친 파일과 줄을 짚는지 잰다.

실행: python -m evaluation.evaluate_analysis --estimate   호출할 분량만 확인한다
      python -m evaluation.evaluate_analysis              측정하고 결과를 저장한다

도구를 쓰는 대화는 부를 때마다 비용이 들어 저장소마다 최근 문항 몇 개만 쓴다. 이미 잰
문항은 건너뛰므로 다시 재려면 analysis_results.json을 지운다.

- search: AI에게 처음 보여 주는 검색 결과
- single: 처음 검색한 코드만 보고 바로 결론을 낸다
- explore: 코드를 더 찾고 읽은 뒤 결론을 낸다. 서비스에서 쓰는 방식이다

두 방식은 같은 인덱스와 같은 검색 문장에서 시작한다. 검색 문장을 만드는 호출은 결과를
나눠 쓰므로 비용과 시간에 넣지 않는다.
"""

import argparse
import json
import re
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, replace
from datetime import date
from pathlib import Path
from statistics import mean

import faiss
from dotenv import load_dotenv

from app.core.config import Config
from app.core.exceptions import GenerationError
from app.core.repository import RepositoryRef
from app.generation.code_tools import SEARCH_RESULTS
from app.generation.issue_analyzer import MAX_TURNS, IssueAnalyzer, search_query
from app.indexing.source_loader import SourceLoader
from app.search.code_chunk import split_supporting
from app.search.code_index import CodeIndex
from app.search.embedder import CodeEmbedder
from app.search.search_service import SearchService
from app.usage.pricing import cost_usd
from evaluation.cached_gemini import TASK, CachedGemini
from evaluation.cases import Case, checkout, load_cases, load_changes

RESULTS = Path(__file__).with_name("analysis_results.json")
CASES_PER_REPOSITORY = 4
TURNS = {"single": 1, "explore": MAX_TURNS}

_HUNK = re.compile(r"^@@ -(\d+)")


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


class OneIndex:
    """평가할 커밋의 인덱스를 IndexStore 대신 돌려준다."""

    def __init__(self, index: CodeIndex):
        self._index = index

    def load(self, repository: RepositoryRef) -> CodeIndex:
        return self._index


class Evaluator:
    def __init__(self, config: Config, gemini: CachedGemini, cache: Path):
        self._config = config
        self._gemini = gemini
        self._cache = cache
        self._loader = SourceLoader(config)

    def index(self, case: Case) -> CodeIndex:
        """서비스처럼 테스트와 예제는 임베딩하지 않고 낱말로만 찾는다."""
        with checkout(self._cache, case) as root:
            main, rest = split_supporting(self._loader.load_chunks(root))
        embedder = CodeEmbedder(self._gemini, self._config)
        vectors = embedder.embed_documents(main, TASK)
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)
        return CodeIndex(main + rest, index, {}, case.commit)

    def search(self, case: Case, index: CodeIndex) -> list[dict]:
        """AI에게 처음 보여 주는 코드의 위치"""
        query = search_query(self._gemini, case.title, case.body, TASK)
        hits = self._service(self._gemini, index).search(
            index,
            query,
            TASK,
            keywords=f"{case.title}\n{case.body}\n{query}",
            top_k=SEARCH_RESULTS,
        )
        return [
            {
                "path": hit.chunk.path,
                "start_line": hit.chunk.start_line,
                "end_line": hit.chunk.end_line,
            }
            for hit in hits
        ]

    def analyze(self, case: Case, index: CodeIndex, mode: str) -> tuple[dict, dict]:
        """분석 결과와 거기에 든 비용을 돌려준다."""
        usage = CaseUsage()
        gemini = self._gemini.with_usage(usage)
        analyzer = IssueAnalyzer(
            gemini, self._service(gemini, index), max_turns=TURNS[mode]
        )
        repository = RepositoryRef(*case.repository.split("/"))
        try:
            analysis = analyzer.analyze(repository, case.title, case.body)
        except GenerationError as error:
            print(f"{case.id} {mode}: {error.message}", flush=True)
            analysis = {"related_files": [], "code_snippets": [], "steps": []}
        return analysis, {
            "steps": len(analysis["steps"]),
            "calls": usage.calls,
            "cost_usd": round(usage.cost_usd, 6),
            "seconds": round(usage.seconds, 1),
        }

    def _service(self, gemini: CachedGemini, index: CodeIndex) -> SearchService:
        return SearchService(
            self._config, CodeEmbedder(gemini, self._config), OneIndex(index)
        )


def changed_lines(patch: str, lines: list[str]) -> set[int]:
    """PR이 바꾼 자리를 고치기 전 파일의 줄 번호로 돌려준다.

    줄을 더하기만 한 곳은 바로 앞줄로 표시한다. PR을 만든 뒤 기준 브랜치가 바뀌어 줄
    번호가 밀릴 수 있어, diff에 적힌 원래 코드를 파일에서 찾아 맞춘다.
    """
    changed: set[int] = set()
    for hunk in re.split(r"^(?=@@ )", patch, flags=re.MULTILINE)[1:]:
        header, *body = hunk.splitlines()
        original = [line[1:] for line in body if line[:1] in (" ", "-")]
        start = _nearest(lines, original, int(_HUNK.match(header)[1]))
        number = start
        for line in body:
            if line.startswith("+"):
                changed.add(max(number - 1, 1))
            elif line[:1] in (" ", "-"):
                if line.startswith("-"):
                    changed.add(number)
                number += 1
    return changed


def _nearest(lines: list[str], block: list[str], expected: int) -> int:
    """block과 같은 코드가 있는 곳 중 expected에 가장 가까운 줄 번호"""
    found = [
        start + 1
        for start in range(len(lines) - len(block) + 1)
        if block and lines[start : start + len(block)] == block
    ]
    return min(found, key=lambda start: abs(start - expected), default=expected)


def judge(
    files: list[str], locations: list[dict], changes: dict[str, set[int]]
) -> dict:
    """고친 파일을 몇 번째로 짚었는지, 고친 줄이 든 코드를 보여 줬는지 판정한다."""
    return {
        "file_rank": next(
            (rank for rank, path in enumerate(files, start=1) if path in changes), None
        ),
        "shows_changed_line": any(
            item["start_line"] <= line <= item["end_line"]
            for item in locations
            for line in changes.get(item["path"], ())
        ),
        "shown_lines": sum(
            item["end_line"] - item["start_line"] + 1 for item in locations
        ),
    }


def summarize_analyses(results: list[dict]) -> dict:
    ranks = [result["file_rank"] for result in results]
    summary = {
        "cases": len(results),
        "first_file_correct": sum(rank == 1 for rank in ranks),
        "file_found": sum(rank is not None for rank in ranks),
        "changed_line_shown": sum(result["shows_changed_line"] for result in results),
        "shown_lines": round(mean(result["shown_lines"] for result in results)),
    }
    for name, digits in (("steps", 1), ("cost_usd", 5), ("seconds", 1)):
        if name in results[0]:
            summary[name] = round(mean(result[name] for result in results), digits)
    return summary


def measure(evaluator: Evaluator, case: Case, patches: dict[str, str]) -> dict:
    index = evaluator.index(case)
    changes = {
        path: changed_lines(patch, index.lines_of(path) or [])
        for path, patch in patches.items()
    }
    found = evaluator.search(case, index)
    files = list(dict.fromkeys(item["path"] for item in found))
    result = {"search": judge(files, found, changes)}
    for mode in TURNS:
        analysis, usage = evaluator.analyze(case, index, mode)
        files = [item["path"] for item in analysis["related_files"]]
        result[mode] = judge(files, analysis["code_snippets"], changes) | usage
    print(case.id, json.dumps(result), flush=True)
    return result


def select(cases: list[Case]) -> list[Case]:
    """저장소마다 최근 PR부터 같은 수를 고른다."""
    by_repository = defaultdict(list)
    for case in cases:
        by_repository[case.repository].append(case)
    return [
        case
        for items in by_repository.values()
        for case in items[:CASES_PER_REPOSITORY]
    ]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--estimate", action="store_true")
    options = parser.parse_args()

    load_dotenv()
    config = replace(Config.from_env(), gemini_max_attempts=8)
    cache = config.data_dir / "evaluation"
    cache.mkdir(parents=True, exist_ok=True)
    cases = select(load_cases(cache))
    patches = load_changes(cache, cases)
    gemini = CachedGemini(config, cache / "gemini.db", offline=options.estimate)
    evaluator = Evaluator(config, gemini, cache)

    results = (
        json.loads(RESULTS.read_text(encoding="utf-8"))["results"]
        if RESULTS.exists()
        else {}
    )
    remaining = [case for case in cases if case.id not in results]
    with ThreadPoolExecutor(max_workers=4) as executor:
        list(executor.map(evaluator.index, remaining))
        if options.estimate:
            characters = sum(map(len, gemini.missing.values()))
            print(
                f"새로 임베딩할 조각 {len(gemini.missing):,}개, {characters:,}자\n"
                f"분석할 문항 {len(remaining)}개 × 방식 {len(TURNS)}가지"
            )
            return
        gemini.embed_missing()

        def run(case: Case) -> tuple[str, dict]:
            return case.id, measure(evaluator, case, patches[case.id])

        for case_id, result in executor.map(run, remaining):
            results[case_id] = result
            _save(config, results)

    for mode, values in _summaries(results).items():
        print(
            f"{mode:8}", "  ".join(f"{name} {value}" for name, value in values.items())
        )


def _summaries(results: dict) -> dict:
    return {
        mode: summarize_analyses([result[mode] for result in results.values()])
        for mode in ("search", *TURNS)
    }


def _save(config: Config, results: dict) -> None:
    result = {
        "measured_at": date.today().isoformat(),
        "llm_model": config.llm_model,
        "thinking_level": config.thinking_level,
        "embedding_model": config.embedding_model,
        "summary": _summaries(results),
        "results": results,
    }
    RESULTS.write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
