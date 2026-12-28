"""요청 본문 검증"""

from .exceptions import ValidationError

MAX_QUERY_LENGTH = 1000


def require_text(data: dict, name: str, max_length: int | None = None) -> str:
    """비어 있지 않은 문자열 필드를 꺼낸다."""
    value = data.get(name)
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"{name} 값이 필요합니다.")
    value = value.strip()
    if max_length and len(value) > max_length:
        raise ValidationError(f"{name}은(는) {max_length}자를 넘을 수 없습니다.")
    return value


def read_messages(data: dict) -> list[dict]:
    """대화 목록을 검증한다. 마지막 메시지는 사용자의 질문이어야 한다."""
    messages = data.get("messages")
    if not isinstance(messages, list) or not messages:
        raise ValidationError("messages 배열이 필요합니다.")

    cleaned = []
    for message in messages:
        if not isinstance(message, dict) or message.get("role") not in (
            "user",
            "assistant",
        ):
            raise ValidationError("메시지 역할은 user 또는 assistant여야 합니다.")
        content = message.get("content")
        if not isinstance(content, str):
            raise ValidationError("메시지 내용은 문자열이어야 합니다.")
        cleaned.append({"role": message["role"], "content": content.strip()})

    if cleaned[-1]["role"] != "user" or not cleaned[-1]["content"]:
        raise ValidationError("마지막 메시지는 비어 있지 않은 질문이어야 합니다.")
    if len(cleaned[-1]["content"]) > MAX_QUERY_LENGTH:
        raise ValidationError(f"질문은 {MAX_QUERY_LENGTH}자를 넘을 수 없습니다.")
    return cleaned
