"""저장소 하나의 코드 검색"""

import hashlib
import threading
from collections import defaultdict
from dataclasses import dataclass

import faiss
import numpy as np

from app.search.code_chunk import CodeChunk
from app.search.keyword_index import KeywordIndex

# 순위를 합칠 때 상위권의 차이를 줄이는 값. 널리 쓰는 60을 그대로 쓴다.
_RRF_K = 60


@dataclass(frozen=True)
class SearchHit:
    chunk: CodeChunk
    # 임베딩하지 않은 테스트와 예제는 None
    similarity: float | None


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
        self._by_path: dict[str, list[CodeChunk]] = defaultdict(list)
        for chunk in chunks:
            self._by_path[chunk.path].append(chunk)
        self._keywords: KeywordIndex | None = None
        self._lock = threading.Lock()

    @property
    def paths(self) -> list[str]:
        return sorted(self._by_path)

    def lines_of(self, path: str) -> list[str] | None:
        """조각을 이어 원래 파일을 되살린다. 인덱스에 없는 파일이면 None이다."""
        if path not in self._by_path:
            return None
        chunks = self._by_path[path]
        lines = [""] * max(chunk.end_line for chunk in chunks)
        for chunk in chunks:
            lines[chunk.start_line - 1 : chunk.end_line] = chunk.content.split("\n")
        return lines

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
    return hashlib.sha256(f"{chunk.title}\0{chunk.content}".encode()).hexdigest()
