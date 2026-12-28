"""이슈 내용으로 검색했을 때 실제로 고친 파일이 상위에 나오는지 잰다.

실행: python -m evaluation.evaluate --estimate   호출할 분량만 확인한다
      python -m evaluation.evaluate              측정하고 results.json에 저장한다

이슈마다 PR이 고치기 전 커밋의 코드를 검색하므로 정답이 코드에 섞이지 않는다.
모두 같은 파일, 같은 모델, 같은 검색 문장을 쓴다.
- legacy: 2025년 방식. 코드만 임베딩하고 질의의 기호를 지운다
- vector: 파일 경로와 코드를 함께 임베딩하고 질의를 그대로 쓴다
- keyword: 식별자를 나눠 찾는 BM25 검색
- hybrid-full: vector와 keyword의 순위를 합친다
- hybrid: hybrid-full에서 테스트와 예제를 임베딩하지 않는다. 서비스에서 쓰는 방식이다
"""

import argparse
import hashlib
import json
import sqlite3
import threading
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import date
from pathlib import Path

import faiss
import numpy as np
from dotenv import load_dotenv

from app.clients.gemini_client import GeminiClient
from app.core.config import Config
from app.generation.issue_analyzer import search_query
from app.indexing.source_loader import SourceLoader
from app.search.code_chunk import CodeChunk, split_supporting
from app.search.code_index import CodeIndex
from app.search.embedder import CodeEmbedder, normalize
from app.search.keyword_index import KeywordIndex
from app.usage.ai_task import AiTask, Feature
from app.usage.usage_store import UsageStore
from evaluation.cases import Case, checkout, load_cases
from evaluation.legacy import CharacterSplitter, preprocess

RESULTS = Path(__file__).with_name("results.json")
MODES = ("legacy", "vector", "keyword", "hybrid-full", "hybrid")
LEGACY_OVERLAP = 500
FILE_RANKS = (1, 3, 5)
TASK = AiTask(Feature.CODE_SEARCH)


class CachedGemini(GeminiClient):
    """한 번 받은 결과를 저장해 다시 쓴다.

    문항마다 커밋이 달라도 코드는 대부분 같다. 여러 문항이 같은 코드를 동시에 요청하지
    않도록 embed는 없는 것을 모아 두기만 하고, embed_missing이 한 번씩 호출한다.
    """

    def __init__(self, config: Config, path: Path, *, offline: bool):
        super().__init__(config, UsageStore(path.with_name("usage.db")))
        self._offline = offline
        self._lock = threading.Lock()
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value BLOB)"
        )
        self.missing: dict[str, str] = {}

    def embed(self, texts, task=None, task_type=None, *, attempts=0):
        dimension = self._config.embedding_dimension
        vectors = []
        for text in texts:
            key = _key(self._config.embedding_model, dimension, text)
            value = self._get(key)
            if value is None:
                self.missing[key] = text
                vectors.append(np.ones(dimension, dtype=np.float32))
            else:
                vectors.append(np.frombuffer(value, dtype=np.float32))
        return vectors

    def embed_missing(self) -> None:
        items = list(self.missing.items())
        size = self._config.embedding_batch_size
        batches = [items[start : start + size] for start in range(0, len(items), size)]

        def embed_batch(batch: list[tuple[str, str]]) -> None:
            vectors = super(CachedGemini, self).embed([text for _, text in batch], TASK)
            for (key, _), vector in zip(batch, vectors, strict=True):
                self._put(key, np.asarray(vector, dtype=np.float32).tobytes())

        with ThreadPoolExecutor(max_workers=4) as executor:
            for done, _ in enumerate(executor.map(embed_batch, batches), start=1):
                if done % 20 == 0 or done == len(batches):
                    print(f"임베딩 {done}/{len(batches)}", flush=True)
        self.missing.clear()

    def generate(self, prompt, task, **options):
        key = _key(self._config.llm_model, prompt)
        value = self._get(key)
        if value is None:
            if self._offline:
                return '{"query": "-"}'
            value = super().generate(prompt, task, **options)
            self._put(key, value)
        return value

    def _get(self, key: str):
        with self._lock:
            row = self._db.execute(
                "SELECT value FROM cache WHERE key = ?", (key,)
            ).fetchone()
        return row[0] if row else None

    def _put(self, key: str, value) -> None:
        with self._lock, self._db:
            self._db.execute("INSERT OR REPLACE INTO cache VALUES (?, ?)", (key, value))


class Evaluator:
    def __init__(self, config: Config, gemini: GeminiClient, cache: Path):
        self._gemini = gemini
        self._cache = cache
        self._top_k = config.search_top_k
        self._embedder = CodeEmbedder(gemini, config)
        self._loader = SourceLoader(config)
        self._legacy_loader = SourceLoader(
            config, CharacterSplitter(config.chunk_size, LEGACY_OVERLAP)
        )
        self._batch = config.embedding_batch_size

    def rankings(self, case: Case, modes: tuple[str, ...]) -> dict[str, list[str]]:
        """방식마다 검색 결과에 나온 파일을 순서대로 돌려준다."""
        issue = f"{case.title}\n{case.body}"
        with checkout(self._cache, case) as root:
            chunks = self._loader.load_chunks(root)
            legacy = self._legacy_loader.load_chunks(root) if "legacy" in modes else []

        results = {}
        if "keyword" in modes:
            hits = KeywordIndex(chunks).search(issue, self._top_k)
            results["keyword"] = [chunks[index].path for index in hits]
        if modes == ("keyword",):
            return {mode: distinct(paths) for mode, paths in results.items()}

        query = search_query(self._gemini, case.title, case.body, TASK)
        if "legacy" in modes:
            vectors = self._embed_raw([chunk.content for chunk in legacy])
            question = self._embed_raw([preprocess(query)])
            results["legacy"] = _search(legacy, vectors, question, self._top_k)
        if "vector" in modes or "hybrid-full" in modes:
            vectors = self._embed_chunks(chunks)
            question = self._embedder.embed_query(query, TASK)
            if "vector" in modes:
                results["vector"] = _search(chunks, vectors, question, self._top_k)
            if "hybrid-full" in modes:
                results["hybrid-full"] = _search(
                    chunks, vectors, question, self._top_k, f"{issue}\n{query}"
                )
        if "hybrid" in modes:
            main, rest = split_supporting(chunks)
            results["hybrid"] = _search(
                main + rest,
                self._embed_chunks(main),
                self._embedder.embed_query(query, TASK),
                self._top_k,
                f"{issue}\n{query}",
            )
        return {mode: distinct(paths) for mode, paths in results.items()}

    def _embed_chunks(self, chunks: list[CodeChunk]) -> np.ndarray:
        return self._embedder.embed_documents(chunks, TASK)

    def _embed_raw(self, texts: list[str]) -> np.ndarray:
        vectors = []
        for start in range(0, len(texts), self._batch):
            vectors += self._gemini.embed(texts[start : start + self._batch], TASK)
        return normalize(vectors)


def _search(
    chunks: list[CodeChunk],
    vectors: np.ndarray,
    question: np.ndarray,
    top_k: int,
    keywords: str | None = None,
) -> list[str]:
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)
    hits = CodeIndex(chunks, index, {}, "").search(question, top_k, keywords)
    return [hit.chunk.path for hit in hits]


def distinct(paths: list[str]) -> list[str]:
    return list(dict.fromkeys(paths))


def rank_of_answer(files: list[str], answers: frozenset[str]) -> int | None:
    """고친 파일 중 가장 위에 나온 것의 순위. 결과에 없으면 None이다."""
    return next(
        (rank for rank, path in enumerate(files, start=1) if path in answers), None
    )


def summarize(ranks: list[int | None]) -> dict:
    found = [rank for rank in ranks if rank]
    return {
        "cases": len(ranks),
        **{
            f"hit@{limit}": round(sum(rank <= limit for rank in found) / len(ranks), 3)
            for limit in FILE_RANKS
        },
        "mrr": round(sum(1 / rank for rank in found) / len(ranks), 3),
    }


def _key(*parts) -> str:
    return hashlib.sha256("\0".join(map(str, parts)).encode()).hexdigest()


def run(cases: list[Case], rankings: Callable[[Case], dict], workers: int) -> dict:
    ranks: dict[str, dict[str, int | None]] = {}
    with ThreadPoolExecutor(max_workers=workers) as executor:
        for case, files in zip(cases, executor.map(rankings, cases), strict=True):
            ranks[case.id] = {
                mode: rank_of_answer(paths, case.files) for mode, paths in files.items()
            }
    return ranks


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--modes", nargs="+", choices=MODES, default=list(MODES))
    parser.add_argument("--repository", help="저장소 하나만 측정한다")
    parser.add_argument("--estimate", action="store_true")
    options = parser.parse_args()

    load_dotenv()
    config = replace(Config.from_env(), gemini_max_attempts=8)
    cache = config.data_dir / "evaluation"
    cache.mkdir(parents=True, exist_ok=True)
    modes = tuple(mode for mode in MODES if mode in options.modes)
    cases = load_cases(cache, options.repository)
    gemini = CachedGemini(config, cache / "gemini.db", offline=options.estimate)
    evaluator = Evaluator(config, gemini, cache)

    def measure() -> dict:
        return run(cases, lambda case: evaluator.rankings(case, modes), workers=4)

    ranks = measure()
    if options.estimate:
        characters = sum(map(len, gemini.missing.values()))
        print(f"새로 임베딩할 조각 {len(gemini.missing):,}개, {characters:,}자")
        return
    if gemini.missing:
        gemini.embed_missing()
        ranks = measure()

    summary = {
        mode: summarize([rank[mode] for rank in ranks.values()]) for mode in modes
    }
    for mode, values in summary.items():
        print(
            f"{mode:12}", "  ".join(f"{name} {value}" for name, value in values.items())
        )
    if modes == MODES and not options.repository:
        result = {
            "measured_at": date.today().isoformat(),
            "llm_model": config.llm_model,
            "embedding_model": config.embedding_model,
            "embedding_dimension": config.embedding_dimension,
            "top_k_chunks": config.search_top_k,
            "summary": summary,
            "by_repository": {
                name: {
                    mode: summarize(
                        [
                            ranks[case.id][mode]
                            for case in cases
                            if case.repository == name
                        ]
                    )
                    for mode in modes
                }
                for name in dict.fromkeys(case.repository for case in cases)
            },
            "ranks": ranks,
        }
        RESULTS.write_text(
            json.dumps(result, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
            newline="\n",
        )


if __name__ == "__main__":
    main()
