"""API 공통 응답 형식"""

from datetime import UTC, datetime


def _timestamp() -> str:
    return datetime.now(UTC).isoformat()


def success_response(data=None, message="요청을 처리했습니다.", status_code=200):
    return {
        "status": "success",
        "message": message,
        "data": data,
        "timestamp": _timestamp(),
    }, status_code


def error_response(message, error_code, status_code):
    return {
        "status": "error",
        "message": message,
        "error_code": error_code,
        "timestamp": _timestamp(),
    }, status_code
