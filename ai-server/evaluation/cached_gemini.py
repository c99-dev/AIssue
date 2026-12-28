"""평가에 쓰는 Gemini 클라이언트. 한 번 받은 결과를 저장해 다시 쓴다."""

import hashlib
import sqlite3
import threading
from concurrent.futures import ThreadPoolExecutor
from copy import copy
from pathlib import Path

import numpy as np

from app.clients.gemini_client import GeminiClient
from app.core.config import Config
from app.usage.ai_task import AiTask, Feature
from app.usage.usage_store import UsageStore

TASK = AiTask(Feature.CODE_SEARCH)


class CachedGemini(GeminiClient):
    """임베딩과 검색 문장을 저장한다. 도구를 쓰는 대화는 저장하지 않는다.

    문항마다 커밋이 달라도 코드는 대부분 같다. 여러 문항이 같은 코드를 동시에 요청하지
    않도록 embed는 없는 것을 모아 두기만 하고, embed_missing이 한 번씩 호출한다. 그
    뒤에 처음 보는 글은 바로 임베딩한다.
    """

    def __init__(self, config: Config, path: Path, *, offline: bool):
        super().__init__(config, UsageStore(path.with_name("usage.db")))
        self._offline = offline
        self._is_collecting = True
        self._lock = threading.Lock()
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value BLOB)"
        )
        self.missing: dict[str, str] = {}

    def with_usage(self, usage) -> "CachedGemini":
        """저장한 결과는 함께 쓰고 사용량만 따로 세는 클라이언트를 만든다."""
        gemini = copy(self)
        gemini._usage = usage
        return gemini

    def embed(self, texts, task=TASK, task_type=None, *, attempts=0):
        dimension = self._config.embedding_dimension
        vectors = []
        for text in texts:
            key = _key(self._config.embedding_model, dimension, text)
            value = self._get(key)
            if value is None and self._is_collecting:
                self.missing[key] = text
                vectors.append(np.ones(dimension, dtype=np.float32))
                continue
            if value is None:
                value = self._embed_and_put([(key, text)], task)[0]
            vectors.append(np.frombuffer(value, dtype=np.float32))
        return vectors

    def embed_missing(self) -> None:
        items = list(self.missing.items())
        size = self._config.embedding_batch_size
        batches = [items[start : start + size] for start in range(0, len(items), size)]
        with ThreadPoolExecutor(max_workers=4) as executor:
            for done, _ in enumerate(
                executor.map(self._embed_and_put, batches), start=1
            ):
                if done % 20 == 0 or done == len(batches):
                    print(f"임베딩 {done}/{len(batches)}", flush=True)
        self.missing.clear()
        self._is_collecting = False

    def _embed_and_put(
        self, items: list[tuple[str, str]], task: AiTask = TASK
    ) -> list[bytes]:
        vectors = super().embed([text for _, text in items], task)
        values = [np.asarray(vector, dtype=np.float32).tobytes() for vector in vectors]
        for (key, _), value in zip(items, values, strict=True):
            self._put(key, value)
        return values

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


def _key(*parts) -> str:
    return hashlib.sha256("\0".join(map(str, parts)).encode()).hexdigest()
