"""문서와 질의를 검색용 단위 벡터로 바꾼다"""

from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np

from app.core.config import Config
from app.services.gemini_service import GeminiService

# task_type 설정을 받는 예전 모델. gemini-embedding-2부터는 본문에 용도를 적는다.
_TASK_TYPE_MODELS = ("gemini-embedding-001",)


class CodeEmbedder:
    def __init__(self, gemini: GeminiService, config: Config):
        self._gemini = gemini
        self._batch_size = config.embedding_batch_size
        self._workers = config.embedding_workers
        self._attempts = config.indexing_max_attempts
        self._uses_task_type = config.embedding_model in _TASK_TYPE_MODELS

    def embed_documents(
        self,
        documents: list[tuple[str, str]],
        on_progress: Callable[[int, int], None] | None = None,
    ) -> np.ndarray:
        """(파일 경로, 코드) 목록을 임베딩한다. 하나라도 실패하면 예외를 던진다.

        실패한 문서를 빼고 저장하면 검색되지 않는 파일이 있다는 사실을 알 수 없다.
        """
        if self._uses_task_type:
            texts = [f"{path}\n{code}" for path, code in documents]
            task_type = "RETRIEVAL_DOCUMENT"
        else:
            texts = [f"title: {path} | text: {code}" for path, code in documents]
            task_type = None

        starts = range(0, len(texts), self._batch_size)
        results: dict[int, list[list[float]]] = {}
        with ThreadPoolExecutor(max_workers=self._workers) as executor:
            futures = {
                executor.submit(
                    self._gemini.embed,
                    texts[start : start + self._batch_size],
                    task_type,
                    attempts=self._attempts,
                ): start
                for start in starts
            }
            try:
                for future in as_completed(futures):
                    results[futures[future]] = future.result()
                    if on_progress:
                        on_progress(len(results), len(futures))
            except Exception:
                executor.shutdown(wait=False, cancel_futures=True)
                raise

        return normalize([vector for start in starts for vector in results[start]])

    def embed_query(self, query: str) -> np.ndarray:
        if self._uses_task_type:
            vectors = self._gemini.embed([query], "CODE_RETRIEVAL_QUERY")
        else:
            vectors = self._gemini.embed([f"task: code retrieval | query: {query}"])
        return normalize(vectors)


def normalize(vectors) -> np.ndarray:
    """내적이 코사인 유사도가 되도록 길이를 1로 맞춘다."""
    matrix = np.asarray(vectors, dtype=np.float32)
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return matrix / np.maximum(norms, 1e-12)
