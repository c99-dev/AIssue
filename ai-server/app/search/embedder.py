"""코드와 질의를 검색용 단위 벡터로 바꾼다"""

import hashlib

import numpy as np

from app.clients.gemini_client import GeminiClient
from app.core.config import Config
from app.search.vector_store import VectorStore
from app.source.code_chunk import CodeChunk
from app.usage.ai_task import AiTask

# API가 한 번에 받는 글의 수
_BATCH_SIZE = 100


class CodeEmbedder:
    def __init__(self, gemini: GeminiClient, config: Config, store: VectorStore):
        self._gemini = gemini
        self._store = store
        self._space = f"{config.embedding_model}/{config.embedding_dimension}"

    def embed_chunks(self, chunks: list[CodeChunk], task: AiTask) -> np.ndarray:
        """처음 보는 조각만 임베딩한다. 하나라도 실패하면 예외를 던진다."""
        texts = [f"title: {chunk.title} | text: {chunk.content}" for chunk in chunks]
        keys = [self._key(text) for text in texts]
        text_of = dict(zip(keys, texts, strict=True))
        known = self._store.get(list(text_of))
        missing = [key for key in text_of if key not in known]
        for start in range(0, len(missing), _BATCH_SIZE):
            batch = missing[start : start + _BATCH_SIZE]
            vectors = normalize(
                self._gemini.embed([text_of[key] for key in batch], task)
            )
            created = dict(zip(batch, vectors, strict=True))
            self._store.put(created)
            known |= created
        return np.stack([known[key] for key in keys])

    def embed_query(self, query: str, task: AiTask) -> np.ndarray:
        text = f"task: code retrieval | query: {query}"
        return normalize(self._gemini.embed([text], task))[0]

    def _key(self, text: str) -> str:
        # 모델이나 차원을 바꾸면 예전 벡터와 섞이지 않게 키에 넣는다.
        return hashlib.sha256(f"{self._space}\0{text}".encode()).hexdigest()


def normalize(vectors) -> np.ndarray:
    """내적이 코사인 유사도가 되도록 길이를 1로 맞춘다."""
    matrix = np.asarray(vectors, dtype=np.float32)
    norms = np.linalg.norm(matrix, axis=1, keepdims=True)
    return matrix / np.maximum(norms, 1e-12)
