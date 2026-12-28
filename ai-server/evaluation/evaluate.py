"""이슈 내용으로 검색했을 때 실제로 고친 파일이 상위에 나오는지 잰다.

실행: python -m evaluation.evaluate --estimate   호출할 분량만 확인한다
      python -m evaluation.evaluate              측정하고 results.json에 저장한다

이슈마다 PR이 고치기 전 커밋의 코드를 검색하므로 정답이 코드에 섞이지 않는다.
네 방식은 같은 파일, 같은 모델, 같은 검색 문장을 쓴다.
- legacy: 2025년 방식. 코드만 임베딩하고 질의의 기호를 지운다
- vector: 파일 경로와 코드를 함께 임베딩하고 질의를 그대로 쓴다
- keyword: 식별자를 나눠 찾는 BM25 검색
- hybrid: vector와 keyword의 순위를 합친다. 서비스에서 쓰는 방식이다
"""

import argparse
import hashlib
import json
import re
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

from app.core.config import Config
from app.services.document_loader import CodeChunk, DocumentLoader
from app.services.embeddings import CodeEmbedder, normalize
from app.services.faiss_service import CodeIndex, KeywordIndex
from app.services.gemini_service import GeminiService
from app.services.issue_analyzer import search_query
from evaluation.cases import Case, checkout, load_cases

RESULTS = Path(__file__).with_name("results.json")
MODES = ("legacy", "vector", "keyword", "hybrid")
LEGACY_OVERLAP = 500
FILE_RANKS = (1, 3, 5)


class CachedGemini(GeminiService):
    """같은 입력을 다시 부르지 않는다. 여러 커밋에 걸쳐 같은 코드가 대부분이다."""

    def __init__(self, config: Config, path: Path, *, dry_run: bool):
        super().__init__(config)
        self._dry_run = dry_run
        self._lock = threading.Lock()
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value BLOB)"
        )
        self.missing: dict[str, int] = {}

    def embed(self, texts, task_type=None):
        keys = [
            _key(self._config.embedding_model, self._config.embedding_dimension, text)
            for text in texts
        ]
        known = {key: self._get(key) for key in keys}
        todo = {
            key: text
            for key, text in zip(keys, texts, strict=True)
            if known[key] is None
        }
        if self._dry_run:
            self.missing.update({key: len(text) for key, text in todo.items()})
            return [[1.0] + [0.0] * (self._config.embedding_dimension - 1)] * len(texts)
        if todo:
            vectors = super().embed(list(todo.values()), task_type)
            for key, vector in zip(todo, vectors, strict=True):
                known[key] = np.asarray(vector, dtype=np.float32).tobytes()
                self._put(key, known[key])
        return [np.frombuffer(known[key], dtype=np.float32) for key in keys]

    def generate(self, prompt, **options):
        key = _key(self._config.llm_model, prompt)
        value = self._get(key)
        if value is None:
            if self._dry_run:
                return '{"query": "-"}'
            value = super().generate(prompt, **options)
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
    def __init__(self, config: Config, gemini: GeminiService, cache: Path):
        self._gemini = gemini
        self._cache = cache
        self._top_k = config.search_top_k
        self._embedder = CodeEmbedder(gemini, config)
        self._loader = DocumentLoader(config)
        self._legacy_loader = DocumentLoader(
            replace(config, chunk_overlap=LEGACY_OVERLAP)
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

        query = search_query(self._gemini, case.title, case.body)
        if "legacy" in modes:
            vectors = self._embed_raw([chunk.content for chunk in legacy])
            question = self._embed_raw([legacy_preprocess(query)])
            results["legacy"] = _search(legacy, vectors, question, self._top_k)
        if "vector" in modes or "hybrid" in modes:
            vectors = self._embedder.embed_documents(
                [(chunk.path, chunk.content) for chunk in chunks]
            )
            question = self._embedder.embed_query(query)
            if "vector" in modes:
                results["vector"] = _search(chunks, vectors, question, self._top_k)
            if "hybrid" in modes:
                results["hybrid"] = _search(
                    chunks, vectors, question, self._top_k, f"{issue}\n{query}"
                )
        return {mode: distinct(paths) for mode, paths in results.items()}

    def _embed_raw(self, texts: list[str]) -> np.ndarray:
        vectors = []
        for start in range(0, len(texts), self._batch):
            vectors += self._gemini.embed(texts[start : start + self._batch])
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


def legacy_preprocess(text: str) -> str:
    """2025년 코드가 검색 문장에 하던 처리를 그대로 옮긴 것"""
    text = re.sub(r"\s+", " ", text.strip())
    return re.sub(r"[^\w\s]", "", text).lower()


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
    gemini = CachedGemini(config, cache / "gemini.db", dry_run=options.estimate)
    evaluator = Evaluator(config, gemini, cache)
    ranks = run(cases, lambda case: evaluator.rankings(case, modes), workers=4)

    if options.estimate:
        characters = sum(gemini.missing.values())
        print(f"새로 임베딩할 조각 {len(gemini.missing):,}개, {characters:,}자")
        return

    summary = {
        mode: summarize([rank[mode] for rank in ranks.values()]) for mode in modes
    }
    for mode, values in summary.items():
        print(
            f"{mode:8}", "  ".join(f"{name} {value}" for name, value in values.items())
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
