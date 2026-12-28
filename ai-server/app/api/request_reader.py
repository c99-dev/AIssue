"""요청 본문을 읽고 검증한다"""

import re

from flask import current_app, request

from app.container import Services
from app.core.exceptions import ValidationError
from app.generation.issue import Comment, Issue
from app.generation.policy_reader import Document

MAX_QUESTION_LENGTH = 1000
_ROLES = ("user", "assistant")
_COMMIT = re.compile(r"[0-9a-f]{40}")


def services() -> Services:
    return current_app.extensions["services"]


def json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValidationError("JSON 본문이 필요합니다.")
    return data


def read_text(data: object, name: str, *, required: bool = True) -> str:
    value = data.get(name) if isinstance(data, dict) else None
    if value is None and not required:
        return ""
    if not isinstance(value, str) or (required and not value.strip()):
        raise ValidationError(f"{name} 값이 필요합니다.")
    return value.strip()


def read_flag(data: object, name: str) -> bool:
    value = data.get(name) if isinstance(data, dict) else None
    if not isinstance(value, bool):
        raise ValidationError(f"{name}은(는) true 또는 false여야 합니다.")
    return value


def read_list(data: object, name: str, *, required: bool = True) -> list:
    value = data.get(name) if isinstance(data, dict) else None
    if value is None and not required:
        return []
    if not isinstance(value, list):
        raise ValidationError(f"{name} 배열이 필요합니다.")
    return value


def read_commit(data: dict) -> str:
    # 파일 이름으로도 쓰므로 커밋 해시만 받는다.
    commit = read_text(data, "commit_sha")
    if not _COMMIT.fullmatch(commit):
        raise ValidationError("commit_sha는 40자리 커밋 해시여야 합니다.")
    return commit


def read_issue(data: dict) -> Issue:
    issue = data.get("issue")
    return Issue(
        title=read_text(issue, "title"),
        body=read_text(issue, "body", required=False),
        comments=[
            Comment(
                author=read_text(comment, "author", required=False),
                body=read_text(comment, "body", required=False),
                is_maintainer=read_flag(comment, "is_maintainer"),
            )
            for comment in read_list(issue, "comments", required=False)
        ],
    )


def read_documents(data: dict) -> list[Document]:
    return [
        Document(read_text(item, "path"), read_text(item, "content", required=False))
        for item in read_list(data, "documents")
    ]


def read_messages(data: dict) -> list[dict]:
    """대화 목록을 검증한다. 마지막 메시지는 사용자의 질문이어야 한다."""
    messages = []
    for message in read_list(data, "messages"):
        role = read_text(message, "role")
        if role not in _ROLES:
            raise ValidationError("메시지 역할은 user 또는 assistant여야 합니다.")
        messages.append({"role": role, "content": read_text(message, "content")})

    if not messages or messages[-1]["role"] != "user":
        raise ValidationError("마지막 메시지는 질문이어야 합니다.")
    if len(messages[-1]["content"]) > MAX_QUESTION_LENGTH:
        raise ValidationError(f"질문은 {MAX_QUESTION_LENGTH}자를 넘을 수 없습니다.")
    return messages
