"""AI 호출 기록

호출마다 한 줄씩 남긴다. 가격이 바뀌어도 지난 비용이 달라지지 않게 비용도 함께 적는다.
이슈나 질문의 내용은 남기지 않는다.
"""

import logging
import sqlite3
import threading
from datetime import UTC, datetime, timedelta
from pathlib import Path

from app.usage.ai_task import AiTask
from app.usage.pricing import TokenUsage, cost_usd

logger = logging.getLogger(__name__)

RECENT_TASKS = 20

_SCHEMA = """
CREATE TABLE IF NOT EXISTS ai_calls (
    id            INTEGER PRIMARY KEY,
    task_id       TEXT NOT NULL,
    feature       TEXT NOT NULL,
    repository    TEXT,
    model         TEXT NOT NULL,
    input_tokens  INTEGER NOT NULL,
    cached_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cost_usd      REAL,
    duration_ms   INTEGER NOT NULL,
    is_success    INTEGER NOT NULL,
    called_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_calls_called_at ON ai_calls (called_at);
"""

# 호출을 묶을 때마다 함께 구하는 값
_TOTALS = """
    COUNT(DISTINCT task_id) AS tasks,
    COUNT(*) AS calls,
    COALESCE(SUM(is_success = 0), 0) AS failed_calls,
    COALESCE(SUM(input_tokens), 0) AS input_tokens,
    COALESCE(SUM(cached_tokens), 0) AS cached_tokens,
    COALESCE(SUM(output_tokens), 0) AS output_tokens,
    COALESCE(SUM(cost_usd), 0) AS cost_usd
"""


class UsageStore:
    def __init__(self, path: Path):
        path.parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._connection = sqlite3.connect(path, check_same_thread=False)
        self._connection.row_factory = sqlite3.Row
        with self._connection:
            self._connection.execute("PRAGMA journal_mode=WAL")
            self._connection.executescript(_SCHEMA)

    def record(
        self,
        task: AiTask,
        model: str,
        usage: TokenUsage,
        *,
        seconds: float,
        is_success: bool,
    ) -> None:
        """호출 하나를 적는다. 기록하지 못해도 이미 받은 AI 답변은 버리지 않는다."""
        try:
            with self._lock, self._connection:
                self._connection.execute(
                    "INSERT INTO ai_calls (task_id, feature, repository, model, "
                    "input_tokens, cached_tokens, output_tokens, cost_usd, "
                    "duration_ms, is_success, called_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        task.id,
                        task.feature,
                        task.repository.full_name if task.repository else None,
                        model,
                        usage.input,
                        usage.cached,
                        usage.output,
                        cost_usd(model, usage),
                        round(seconds * 1000),
                        is_success,
                        datetime.now(UTC).isoformat(timespec="seconds"),
                    ),
                )
        except sqlite3.Error:
            logger.exception("AI 사용량을 기록하지 못했습니다.")

    def summarize(self, days: int) -> dict:
        """최근 days일의 합계와 기능별·날짜별 사용량, 마지막 작업들을 돌려준다."""
        since = (datetime.now(UTC) - timedelta(days=days)).isoformat(timespec="seconds")
        recent = "FROM ai_calls WHERE called_at >= ? GROUP BY {} ORDER BY {}"
        return {
            "total": self._query(
                f"SELECT {_TOTALS}, COALESCE(SUM(cost_usd IS NULL), 0) "
                "AS unpriced_calls FROM ai_calls WHERE called_at >= ?",
                since,
            )[0],
            "by_feature": self._query(
                f"SELECT feature, {_TOTALS} "
                + recent.format("feature", "cost_usd DESC"),
                since,
            ),
            # 운영자가 보는 날짜에 맞춰 한국 시간으로 나눈다.
            "by_day": self._query(
                f"SELECT date(called_at, '+9 hours') AS date, {_TOTALS} "
                + recent.format("date", "date"),
                since,
            ),
            "recent_tasks": self._query(
                "SELECT task_id, feature, repository, MIN(called_at) AS started_at, "
                f"SUM(duration_ms) AS duration_ms, {_TOTALS} "
                + recent.format("task_id", "started_at DESC, MIN(id) DESC")
                + f" LIMIT {RECENT_TASKS}",
                since,
            ),
        }

    def close(self) -> None:
        with self._lock:
            self._connection.close()

    def _query(self, sql: str, *values) -> list[dict]:
        with self._lock:
            return [dict(row) for row in self._connection.execute(sql, values)]
