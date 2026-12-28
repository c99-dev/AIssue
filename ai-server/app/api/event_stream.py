"""작업하는 과정을 한 줄에 JSON 하나씩 나눠 보낸다"""

import json
import logging
from collections.abc import Iterator

from flask import Response

from app.core.exceptions import AppError

logger = logging.getLogger(__name__)


def stream_events(events: Iterator[dict]) -> Response:
    return Response(_to_lines(events), mimetype="application/x-ndjson")


def _to_lines(events: Iterator[dict]) -> Iterator[str]:
    """보내기 시작한 뒤에는 상태 코드를 바꿀 수 없어 오류도 이벤트로 알린다."""
    try:
        for event in events:
            yield _line(event)
    except AppError as error:
        yield _error(error.error_code, error.message)
    except Exception:
        logger.exception("작업 중 예상하지 못한 오류")
        yield _error("INTERNAL_ERROR", "서버 내부 오류가 발생했습니다.")


def _error(code: str, message: str) -> str:
    return _line({"type": "error", "error_code": code, "message": message})


def _line(event: dict) -> str:
    return json.dumps(event, ensure_ascii=False) + "\n"
