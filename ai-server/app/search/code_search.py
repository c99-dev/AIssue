"""이슈나 질문과 관련된 코드를 찾는다"""

from collections import defaultdict

import numpy as np

from app.core.config import Config
from app.search.embedder import CodeEmbedder
from app.source.code_chunk import CodeChunk, is_supporting
from app.source.code_snapshot import CodeSnapshot
from app.usage.ai_task import AiTask

# 순위를 합칠 때 상위권의 차이를 줄이는 값. 널리 쓰는 60을 그대로 쓴다.
_RRF_K = 60
# 한 파일의 조각이 몰려 나와도 다른 파일까지 보이도록 넉넉히 찾는 수
_RELATED_CHUNKS = 20


class CodeSearch:
    """낱말이 겹치는 후보를 먼저 추리고 그 후보만 임베딩해 순위를 다시 매긴다.

    저장소 전체를 임베딩하지 않으므로 비용이 저장소 크기가 아니라 검색 횟수에
    비례하고, 처음 보는 저장소도 미리 준비할 것이 없다.
    """

    def __init__(self, config: Config, embedder: CodeEmbedder):
        self._candidates = config.search_candidates
        self._embedder = embedder

    def search(
        self,
        snapshot: CodeSnapshot,
        query: str,
        task: AiTask,
        *,
        keywords: str | None = None,
        emphasis: str = "",
        top_k: int,
    ) -> list[CodeChunk]:
        """query는 의미 비교에, keywords와 emphasis는 낱말 비교에 쓴다."""
        by_keyword = snapshot.main_keywords.search(
            keywords or query, self._candidates, emphasis=emphasis
        )
        if not by_keyword:
            return []
        chunks = [snapshot.main_chunks[index] for index in by_keyword]
        similarities = self._embedder.embed_chunks(
            chunks, task
        ) @ self._embedder.embed_query(query, task)
        by_meaning = np.argsort(-similarities, kind="stable")
        ranking = merge_rankings([range(len(chunks)), by_meaning.tolist()])
        return [chunks[position] for position in ranking[:top_k]]

    def search_tests(
        self, snapshot: CodeSnapshot, query: str, *, emphasis: str = "", top_k: int
    ) -> list[CodeChunk]:
        """테스트와 예제는 낱말로만 찾는다. 이름이 고칠 코드와 겹쳐 그것으로 충분하다."""
        found = snapshot.supporting_keywords.search(query, top_k, emphasis=emphasis)
        return [snapshot.supporting_chunks[index] for index in found]

    def related_files(
        self, snapshot: CodeSnapshot, path: str, *, top_k: int
    ) -> list[str]:
        """없는 파일 이름의 낱말로 실제 파일을 찾는다. (test_image_exif.py → test_image.py)"""
        if is_supporting(path):
            keywords, chunks = snapshot.supporting_keywords, snapshot.supporting_chunks
        else:
            keywords, chunks = snapshot.main_keywords, snapshot.main_chunks
        found = keywords.search(path, _RELATED_CHUNKS)
        return list(dict.fromkeys(chunks[index].path for index in found))[:top_k]


def merge_rankings(rankings: list) -> list[int]:
    """점수의 단위가 다른 순위를 RRF로 합친다."""
    scores: dict[int, float] = defaultdict(float)
    for ranking in rankings:
        for rank, item in enumerate(ranking, start=1):
            scores[item] += 1 / (_RRF_K + rank)
    return sorted(scores, key=scores.__getitem__, reverse=True)
