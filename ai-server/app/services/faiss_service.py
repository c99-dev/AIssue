"""코드 인덱스 저장과 검색"""

import hashlib
import json
import logging
import math
import re
import shutil
import threading
import uuid
from collections import Counter, OrderedDict, defaultdict
from dataclasses import asdict, dataclass
from pathlib import Path

import faiss
import numpy as np

from app.core.config import Config
from app.core.exceptions import IndexNotFoundError
from app.core.repository import RepositoryRef
from app.services.document_loader import CodeChunk

logger = logging.getLogger(__name__)

# 분할 방식이나 임베딩 입력 형식을 바꾸면 올린다. 예전 인덱스는 다시 만든다.
INDEX_FORMAT = 1

_WORD = re.compile(r"[A-Za-z_][A-Za-z0-9_]*|\d+")
_SUBWORD = re.compile(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+")
_RRF_K = 60


@dataclass(frozen=True)
class SearchHit:
    chunk: CodeChunk
    # 임베딩하지 않은 테스트와 예제는 None
    similarity: float | None


def tokenize(text: str) -> list[str]:
    """식별자를 원형과 낱말로 함께 나눈다. (getUserName → getusername, get, user, name)"""
    tokens = []
    for word in _WORD.findall(text):
        lowered = word.lower()
        tokens.append(lowered)
        parts = [part.lower() for part in _SUBWORD.findall(word)]
        if len(parts) > 1:
            tokens.extend(parts)
    return tokens


class KeywordIndex:
    """함수명, 오류명, 파일 경로처럼 정확한 낱말을 찾는 BM25 검색"""

    def __init__(self, chunks: list[CodeChunk], k1: float = 1.2, b: float = 0.75):
        postings: dict[str, list[tuple[int, int]]] = defaultdict(list)
        lengths = np.zeros(len(chunks), dtype=np.float32)
        for index, chunk in enumerate(chunks):
            counts = Counter(tokenize(f"{chunk.path}\n{chunk.content}"))
            lengths[index] = sum(counts.values())
            for token, count in counts.items():
                postings[token].append((index, count))

        normalizer = k1 * (1 - b + b * lengths / max(float(lengths.mean()), 1.0))
        self._size = len(chunks)
        self._weights = {}
        for token, entries in postings.items():
            ids, counts = np.array(entries, dtype=np.int32).T
            idf = math.log(1 + (self._size - len(ids) + 0.5) / (len(ids) + 0.5))
            weights = idf * counts * (k1 + 1) / (counts + normalizer[ids])
            self._weights[token] = (ids, weights.astype(np.float32))

    def search(self, query: str, limit: int) -> list[int]:
        scores = np.zeros(self._size, dtype=np.float32)
        for token in set(tokenize(query)):
            if token in self._weights:
                ids, weights = self._weights[token]
                scores[ids] += weights
        order = np.argsort(-scores, kind="stable")[:limit]
        return [int(index) for index in order if scores[index] > 0]


class CodeIndex:
    """저장소 하나의 검색 인덱스

    임베딩한 조각을 앞에 두어 벡터 번호와 조각 번호가 같다. 뒤에 남은 조각은
    키워드로만 찾는다.
    """

    def __init__(
        self,
        chunks: list[CodeChunk],
        index: faiss.Index,
        documents: dict[str, dict[str, str]],
        commit: str,
    ):
        self.chunks = chunks
        self.documents = documents
        self.commit = commit
        self._index = index
        self._keywords: KeywordIndex | None = None
        self._lock = threading.Lock()

    def search(
        self,
        query_vector: np.ndarray,
        top_k: int,
        keywords: str | None = None,
    ) -> list[SearchHit]:
        """벡터 순위와 키워드 순위를 합쳐 상위 조각을 돌려준다.

        두 점수는 단위가 달라 더할 수 없으므로 순위만 쓰는 RRF로 합친다.
        """
        candidates = max(top_k * 5, 50)
        similarities, ids = self._index.search(
            query_vector, min(candidates, self._index.ntotal)
        )
        rankings = [[int(i) for i in ids[0] if i >= 0]]
        if keywords:
            rankings.append(self._keyword_index().search(keywords, candidates))

        scores: dict[int, float] = defaultdict(float)
        for ranking in rankings:
            for rank, index in enumerate(ranking, start=1):
                scores[index] += 1 / (_RRF_K + rank)

        known = dict(zip(rankings[0], map(float, similarities[0]), strict=False))
        hits = []
        for index in sorted(scores, key=scores.__getitem__, reverse=True)[:top_k]:
            similarity = known.get(index)
            if similarity is None and index < self._index.ntotal:
                similarity = float(self._index.reconstruct(index) @ query_vector[0])
            hits.append(SearchHit(self.chunks[index], similarity))
        return hits

    def vectors_by_content(self) -> dict[str, np.ndarray]:
        """내용이 같은 조각의 임베딩을 다시 쓰기 위한 표"""
        vectors = self._index.reconstruct_n(0, self._index.ntotal)
        return {
            content_key(chunk): vector
            for chunk, vector in zip(self.chunks, vectors, strict=False)
        }

    def _keyword_index(self) -> KeywordIndex:
        with self._lock:
            if self._keywords is None:
                self._keywords = KeywordIndex(self.chunks)
            return self._keywords


def content_key(chunk: CodeChunk) -> str:
    return hashlib.sha256(f"{chunk.path}\0{chunk.content}".encode()).hexdigest()


class IndexStore:
    """인덱스를 파일로 저장한다.

    manifest에 임베딩 모델과 차원, 분할 설정을 함께 적어 두고 현재 설정과 다르면
    없는 것으로 본다. 서로 다른 모델의 벡터가 섞이는 일을 막는다.
    """

    def __init__(self, config: Config):
        self._root = config.data_dir / "indexes"
        self._limit = config.loaded_index_limit
        self._spec = {
            "format": INDEX_FORMAT,
            "embedding_model": config.embedding_model,
            "embedding_dimension": config.embedding_dimension,
            "chunk_size": config.chunk_size,
            "chunk_overlap": config.chunk_overlap,
        }
        self._loaded: OrderedDict[str, CodeIndex] = OrderedDict()
        self._lock = threading.RLock()

    def commit_of(self, repository: RepositoryRef) -> str | None:
        """현재 설정으로 만든 인덱스가 있으면 그 커밋을 돌려준다."""
        path = repository.path_in(self._root) / "manifest.json"
        try:
            manifest = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        return manifest.get("commit") if manifest.get("spec") == self._spec else None

    def load(self, repository: RepositoryRef) -> CodeIndex:
        with self._lock:
            commit = self.commit_of(repository)
            if commit is None:
                self._loaded.pop(repository.key, None)
                raise IndexNotFoundError(
                    "저장소 분석 결과가 없습니다. 저장소를 먼저 분석해 주세요."
                )
            cached = self._loaded.get(repository.key)
            if cached is None or cached.commit != commit:
                cached = self._read(repository.path_in(self._root), commit)
                self._loaded[repository.key] = cached
            self._loaded.move_to_end(repository.key)
            while len(self._loaded) > self._limit:
                self._loaded.popitem(last=False)
            return cached

    def save(
        self,
        repository: RepositoryRef,
        commit: str,
        chunks: list[CodeChunk],
        vectors: np.ndarray,
        documents: dict[str, dict[str, str]],
    ) -> None:
        """임시 폴더에 모두 쓴 다음 한 번에 바꾼다. 도중에 멈춰도 이전 인덱스가 남는다."""
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)

        target = repository.path_in(self._root)
        target.parent.mkdir(parents=True, exist_ok=True)
        suffix = uuid.uuid4().hex
        staging = target.with_name(f".{target.name}.{suffix}.new")
        previous = target.with_name(f".{target.name}.{suffix}.old")
        staging.mkdir()
        try:
            # faiss.write_index는 Windows에서 한글이 든 경로를 열지 못한다.
            (staging / "index.faiss").write_bytes(faiss.serialize_index(index))
            _write_json(staging / "chunks.json", [asdict(chunk) for chunk in chunks])
            _write_json(staging / "documents.json", documents)
            _write_json(
                staging / "manifest.json", {"spec": self._spec, "commit": commit}
            )
            with self._lock:
                if target.exists():
                    target.rename(previous)
                staging.rename(target)
                self._loaded.pop(repository.key, None)
        finally:
            shutil.rmtree(staging, ignore_errors=True)
            shutil.rmtree(previous, ignore_errors=True)

    def save_documents(self, repository: RepositoryRef, index: CodeIndex) -> None:
        """문서에 더한 요약을 저장한다. 그사이 인덱스가 바뀌었으면 저장하지 않는다."""
        path = repository.path_in(self._root)
        with self._lock:
            if self.commit_of(repository) != index.commit:
                return
            staging = path / "documents.json.new"
            _write_json(staging, index.documents)
            staging.replace(path / "documents.json")

    @staticmethod
    def _read(path: Path, commit: str) -> CodeIndex:
        chunks = json.loads((path / "chunks.json").read_text(encoding="utf-8"))
        documents = json.loads((path / "documents.json").read_text(encoding="utf-8"))
        return CodeIndex(
            [CodeChunk(**chunk) for chunk in chunks],
            faiss.deserialize_index(np.fromfile(path / "index.faiss", dtype=np.uint8)),
            documents,
            commit,
        )


def _write_json(path: Path, value) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
