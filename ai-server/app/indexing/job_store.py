"""인덱싱 작업 상태 저장소

상태를 SQLite 파일에 두어 서버를 다시 시작해도 진행 중이던 작업과 실패 원인이 남는다.

    (없음) → queued → indexing → completed
                ↑         └────→ failed
                └── 완료되거나 실패한 저장소는 다시 요청할 수 있다
"""

import json
import sqlite3
import threading
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import Path

from app.core.repository import RepositoryRef

ACTIVE_STATUSES = ("queued", "indexing")

_SCHEMA = """
CREATE TABLE IF NOT EXISTS indexing_jobs (
    repository_key TEXT PRIMARY KEY,
    full_name      TEXT NOT NULL,
    status         TEXT NOT NULL,
    progress       INTEGER NOT NULL DEFAULT 0,
    step           TEXT NOT NULL DEFAULT '',
    error_code     TEXT,
    error_message  TEXT,
    commit_sha     TEXT,
    user_ids       TEXT NOT NULL DEFAULT '[]',
    max_source_mb  INTEGER,
    attempts       INTEGER NOT NULL DEFAULT 0,
    requested_at   TEXT NOT NULL,
    started_at     TEXT,
    finished_at    TEXT
)
"""


@dataclass(frozen=True)
class IndexingJob:
    repository: RepositoryRef
    status: str
    progress: int = 0
    step: str = ""
    error_code: str | None = None
    error_message: str | None = None
    commit_sha: str | None = None
    user_ids: list[int] = field(default_factory=list)
    max_source_mb: int | None = None
    attempts: int = 0
    requested_at: str = ""
    started_at: str | None = None
    finished_at: str | None = None

    @property
    def is_active(self) -> bool:
        return self.status in ACTIVE_STATUSES

    def estimated_completion(self, now: datetime | None = None) -> datetime | None:
        """지금까지 걸린 시간과 진행률로 끝나는 시각을 추정한다."""
        if self.status != "indexing" or not self.started_at or self.progress < 10:
            return None
        now = now or _now()
        elapsed = (now - datetime.fromisoformat(self.started_at)).total_seconds()
        return now + timedelta(seconds=elapsed * (100 - self.progress) / self.progress)


class JobStore:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()
        self._connection = sqlite3.connect(path, check_same_thread=False)
        self._connection.row_factory = sqlite3.Row
        with self._connection:
            self._connection.execute("PRAGMA journal_mode=WAL")
            self._connection.execute(_SCHEMA)
            self._add_missing_columns()

    def _add_missing_columns(self) -> None:
        """2026년 12월 28일에 처음 배포한 파일에는 없는 열을 더한다."""
        columns = self._connection.execute("PRAGMA table_info(indexing_jobs)")
        if "max_source_mb" not in {column["name"] for column in columns}:
            self._connection.execute(
                "ALTER TABLE indexing_jobs ADD COLUMN max_source_mb INTEGER"
            )

    def request(
        self,
        repository: RepositoryRef,
        user_id: int | None = None,
        max_source_mb: int | None = None,
    ) -> tuple[IndexingJob, bool]:
        """작업을 등록하고 (작업, 새로 등록했는지)를 돌려준다.

        이미 진행 중이면 새로 만들지 않고 알림을 받을 사용자만 추가한다.
        """
        with self._lock, self._connection:
            job = self.get(repository)
            user_ids = list(job.user_ids) if job and job.is_active else []
            if user_id is not None and user_id not in user_ids:
                user_ids.append(user_id)

            if job and job.is_active:
                self._update(repository, user_ids=json.dumps(user_ids))
                return self.get(repository), False

            self._connection.execute(
                "INSERT OR REPLACE INTO indexing_jobs "
                "(repository_key, full_name, status, step, user_ids, max_source_mb, "
                "requested_at) VALUES (?, ?, 'queued', '분석 순서를 기다리는 중', "
                "?, ?, ?)",
                (
                    repository.key,
                    repository.full_name,
                    json.dumps(user_ids),
                    max_source_mb,
                    _now().isoformat(),
                ),
            )
            return self.get(repository), True

    def get(self, repository: RepositoryRef) -> IndexingJob | None:
        with self._lock:
            row = self._connection.execute(
                "SELECT * FROM indexing_jobs WHERE repository_key = ?",
                (repository.key,),
            ).fetchone()
        return _to_job(row) if row else None

    def active(self) -> list[IndexingJob]:
        with self._lock:
            rows = self._connection.execute(
                "SELECT * FROM indexing_jobs WHERE status IN (?, ?) "
                "ORDER BY requested_at",
                ACTIVE_STATUSES,
            ).fetchall()
        return [_to_job(row) for row in rows]

    def start(self, repository: RepositoryRef) -> None:
        with self._lock, self._connection:
            self._connection.execute(
                "UPDATE indexing_jobs SET status = 'indexing', progress = 0, "
                "attempts = attempts + 1, started_at = ? WHERE repository_key = ?",
                (_now().isoformat(), repository.key),
            )

    def advance(self, repository: RepositoryRef, progress: int, step: str) -> None:
        with self._lock, self._connection:
            self._update(repository, progress=progress, step=step)

    def complete(self, repository: RepositoryRef, commit_sha: str) -> IndexingJob:
        return self._finish(
            repository,
            status="completed",
            progress=100,
            step="분석을 마쳤습니다.",
            commit_sha=commit_sha,
        )

    def fail(
        self, repository: RepositoryRef, error_code: str, error_message: str
    ) -> IndexingJob:
        return self._finish(
            repository,
            status="failed",
            step="분석에 실패했습니다.",
            error_code=error_code,
            error_message=error_message,
        )

    def close(self) -> None:
        with self._lock:
            self._connection.close()

    def _finish(self, repository: RepositoryRef, **values) -> IndexingJob:
        with self._lock, self._connection:
            self._update(repository, finished_at=_now().isoformat(), **values)
            return self.get(repository)

    def _update(self, repository: RepositoryRef, **values) -> None:
        # 열 이름은 이 클래스 안에서만 정하고 값은 모두 바인딩한다.
        columns = ", ".join(f"{name} = ?" for name in values)
        self._connection.execute(
            f"UPDATE indexing_jobs SET {columns} WHERE repository_key = ?",
            (*values.values(), repository.key),
        )


def _to_job(row: sqlite3.Row) -> IndexingJob:
    values = dict(row)
    values.pop("repository_key")
    return IndexingJob(
        repository=RepositoryRef.parse(values.pop("full_name")),
        user_ids=json.loads(values.pop("user_ids")),
        **values,
    )


def _now() -> datetime:
    return datetime.now(UTC)
