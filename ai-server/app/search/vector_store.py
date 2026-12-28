"""한 번 만든 임베딩을 다시 쓴다

내용이 같으면 저장소나 커밋이 달라도 같은 벡터를 쓴다.
"""

import sqlite3
import threading
from pathlib import Path

import numpy as np

_SCHEMA = (
    "CREATE TABLE IF NOT EXISTS vectors (key TEXT PRIMARY KEY, value BLOB NOT NULL)"
)


class VectorStore:
    def __init__(self, path: Path, limit: int):
        path.parent.mkdir(parents=True, exist_ok=True)
        self._limit = limit
        self._lock = threading.Lock()
        self._connection = sqlite3.connect(path, check_same_thread=False)
        with self._connection:
            self._connection.execute("PRAGMA journal_mode=WAL")
            self._connection.execute(_SCHEMA)

    def get(self, keys: list[str]) -> dict[str, np.ndarray]:
        marks = ",".join("?" * len(keys))
        with self._lock:
            rows = self._connection.execute(
                f"SELECT key, value FROM vectors WHERE key IN ({marks})", keys
            ).fetchall()
        return {key: np.frombuffer(value, dtype=np.float32) for key, value in rows}

    def put(self, vectors: dict[str, np.ndarray]) -> None:
        """상한을 넘으면 먼저 넣은 것부터 지운다."""
        with self._lock, self._connection:
            self._connection.executemany(
                "INSERT OR REPLACE INTO vectors VALUES (?, ?)",
                [(key, vector.tobytes()) for key, vector in vectors.items()],
            )
            self._connection.execute(
                "DELETE FROM vectors WHERE rowid <= "
                "(SELECT rowid FROM vectors ORDER BY rowid DESC LIMIT 1 OFFSET ?)",
                (self._limit,),
            )

    def close(self) -> None:
        with self._lock:
            self._connection.close()
