"""평가에 쓰는 Gemini 클라이언트. 한 번 받은 결과를 저장해 다시 쓴다."""

import hashlib
import sqlite3
import threading
from copy import copy
from pathlib import Path

import numpy as np

from app.clients.gemini_client import GeminiClient
from app.core.config import Config
from app.usage.ai_task import AiTask, Feature
from app.usage.usage_store import UsageStore

TASK = AiTask(Feature.ISSUE_ANALYSIS)


class CachedGemini(GeminiClient):
    """임베딩과 짧은 생성 결과를 저장한다. 도구를 쓰는 대화는 저장하지 않는다.

    offline이면 API를 부르지 않고 없는 결과의 분량만 센다.
    """

    def __init__(self, config: Config, path: Path, *, offline: bool):
        super().__init__(config, UsageStore(path.with_name("usage.db")))
        self._offline = offline
        self._lock = threading.Lock()
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.execute(
            "CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value BLOB)"
        )
        self._missing: dict[str, int] = {}

    def with_usage(self, usage) -> "CachedGemini":
        """저장한 결과는 함께 쓰고 사용량만 따로 세는 클라이언트를 만든다."""
        gemini = copy(self)
        gemini._usage = usage
        return gemini

    def describe_missing(self) -> str:
        characters = sum(self._missing.values())
        return f"새로 부를 글 {len(self._missing):,}개, {characters:,}자"

    def embed(self, texts, task=TASK):
        dimension = self._config.embedding_dimension
        keys = [_key(self._config.embedding_model, dimension, text) for text in texts]
        values = [self._get(key) for key in keys]
        missing = [index for index, value in enumerate(values) if value is None]
        if missing and self._offline:
            self._missing |= {keys[index]: len(texts[index]) for index in missing}
        elif missing:
            created = super().embed([texts[index] for index in missing], task)
            for index, vector in zip(missing, created, strict=True):
                values[index] = np.asarray(vector, dtype=np.float32).tobytes()
                self._put(keys[index], values[index])
        return [
            np.ones(dimension, dtype=np.float32)
            if value is None
            else np.frombuffer(value, dtype=np.float32)
            for value in values
        ]

    def generate(self, prompt, task, **options):
        key = _key(self._config.llm_model, prompt)
        value = self._get(key)
        if value is None and self._offline:
            self._missing[key] = len(prompt)
            return '{"query": "-"}'
        if value is None:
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
