"""AI가 제안한 수정을 원본에 적용해 확인하고 diff를 만든다

모델이 쓴 diff는 줄 번호나 앞뒤 코드가 틀려 적용되지 않는 일이 잦다. 바꿀 코드와 새
코드만 받아 여기서 적용하므로 돌려준 diff는 분석한 커밋에 항상 적용된다. 파일은
메모리에서만 고친다.
"""

import difflib
import logging
import re
from collections.abc import Iterator
from dataclasses import dataclass

from app.clients.gemini_conversation import Conversation, Tool, ToolCall
from app.generation.code_tools import CodeTools
from app.source.code_snapshot import CodeSnapshot
from app.source.syntax import GRAMMARS, find_error_line, find_missing_imports

logger = logging.getLogger(__name__)

MAX_CHANGES = 8
# 적용하지 못한 수정을 고쳐 다시 낼 수 있는 횟수
MAX_FIXES = 2
_NEW_PATH = re.compile(r"(?!.*(^|/)\.\.?(/|$))[\w@+\-.][\w@+\-./ ]*")

CHANGES_SCHEMA = {
    "type": "array",
    "description": f"고칠 부분. {MAX_CHANGES}개까지",
    "items": {
        "type": "object",
        "properties": {
            "path": {"type": "string"},
            "old_code": {
                "type": "string",
                "description": (
                    "바꿀 코드. 읽은 코드를 줄 번호만 빼고 들여쓰기까지 그대로 옮긴다. "
                    "파일에서 한 곳만 가리키도록 앞뒤 줄을 포함한다. 새 파일이면 비운다."
                ),
            },
            "new_code": {
                "type": "string",
                "description": "old_code 자리에 들어갈 코드. 들여쓰기를 맞춘다.",
            },
        },
        "required": ["path", "old_code", "new_code"],
    },
}
FIX_CHANGES = Tool(
    "fix_changes",
    "수정안을 다시 낸다. 잘된 수정도 빼지 말고 모두 넣는다.",
    {
        "type": "object",
        "properties": {"changes": CHANGES_SCHEMA},
        "required": ["changes"],
    },
)


class ChangeError(Exception):
    """수정을 적용하지 못한 이유. 모델이 고쳐 다시 낼 수 있게 글로 적는다."""


@dataclass(frozen=True)
class FileChange:
    path: str
    diff: str
    # 문법을 모르거나 원래부터 오류로 읽히는 파일은 확인하지 못한다.
    is_syntax_checked: bool
    # 고친 뒤의 파일 전체. 영향을 살펴볼 때만 쓴다.
    text: str

    def to_dict(self) -> dict:
        return {
            "path": self.path,
            "diff": self.diff,
            "is_syntax_checked": self.is_syntax_checked,
        }


def settle_changes(
    conversation: Conversation,
    tools: CodeTools,
    calls: list[ToolCall],
    submitted: ToolCall,
) -> Iterator[dict]:
    """수정안을 원본에 적용해 본다. 실패하면 이유를 알려 주고 다시 내게 한다.

    적용한 수정을 돌려준다. 수정안을 내지 않았으면 빈 목록, 끝내 적용하지 못했으면
    None이다.
    """
    snapshot = tools.snapshot
    for attempt in range(MAX_FIXES + 1):
        changes = submitted.arguments.get("changes")
        if not changes:
            return []
        try:
            applied = apply_changes(snapshot, changes)
            _require_imports(snapshot, applied)
        except ChangeError as error:
            logger.info("%s: 수정안 적용 실패. %s", snapshot.repository.key, error)
            if attempt == MAX_FIXES:
                break
            # 함께 부른 도구가 있으면 그 호출에도 모두 답해야 대화를 이어 갈 수 있다.
            conversation.add_results([(call, str(error)) for call in calls])
            calls = conversation.request_calls([FIX_CHANGES.name])
            if not calls:
                break
            submitted = calls[0]
            continue
        yield tools.add_step("check", ", ".join(item.path for item in applied))
        return applied
    return None


def apply_changes(snapshot: CodeSnapshot, changes: object) -> list[FileChange]:
    """수정을 차례로 적용해 파일마다 diff를 만든다. 하나라도 실패하면 ChangeError다."""
    if not isinstance(changes, list):
        raise ChangeError("changes는 배열이어야 합니다.")
    if len(changes) > MAX_CHANGES:
        raise ChangeError(f"수정은 {MAX_CHANGES}개까지 낼 수 있습니다.")

    edited: dict[str, str] = {}
    for number, change in enumerate(changes, start=1):
        path, old, new = _read(number, change)
        before = edited.get(path, snapshot.text_of(path))
        try:
            edited[path] = (
                _create(path, old, new)
                if before is None
                else (_replace(before, old, new))
            )
        except ChangeError as error:
            raise ChangeError(f"{number}번째 수정({path}): {error}") from None
    return [_compare(snapshot, path, after) for path, after in edited.items()]


def _require_imports(snapshot: CodeSnapshot, changes: list[FileChange]) -> None:
    """문법은 맞지만 실행하면 바로 실패하는 수정을 거른다."""
    for change in changes:
        before = snapshot.text_of(change.path) or ""
        if missing := find_missing_imports(change.path, before, change.text):
            raise ChangeError(
                f"{change.path}: {', '.join(missing)}을(를) 쓰지만 이 파일에서 import하지 "
                "않습니다. import를 더하는 수정도 함께 내세요."
            )


def _read(number: int, change: object) -> tuple[str, str, str]:
    values = change if isinstance(change, dict) else {}
    fields = [values.get(name) for name in ("path", "old_code", "new_code")]
    if not all(isinstance(value, str) for value in fields):
        raise ChangeError(f"{number}번째 수정에 path, old_code, new_code가 필요합니다.")
    path, old, new = fields
    return path, old.replace("\r\n", "\n"), new.replace("\r\n", "\n")


def _create(path: str, old: str, new: str) -> str:
    if old.strip():
        raise ChangeError("이 경로의 파일이 없습니다. 읽은 파일의 경로를 쓰세요.")
    if not _NEW_PATH.fullmatch(path):
        raise ChangeError("새 파일의 경로가 올바르지 않습니다.")
    return new.rstrip("\n") + "\n"


def _replace(text: str, old: str, new: str) -> str:
    if not old.strip():
        raise ChangeError("이미 있는 파일입니다. 바꿀 코드를 old_code에 적으세요.")
    # 앞뒤 빈 줄만 다른 것은 같은 코드로 본다.
    if old not in text:
        old, new = old.strip("\n"), new.strip("\n")
    count = text.count(old)
    if count == 0:
        raise ChangeError(
            "old_code와 똑같은 코드가 없습니다. 가장 비슷한 부분은 다음과 같습니다.\n"
            + _find_similar(text, old)
        )
    if count > 1:
        raise ChangeError(
            f"old_code가 {count}곳에 있습니다. 한 곳만 가리키도록 앞뒤 줄을 더 넣으세요."
        )
    return text.replace(old, new)


def _find_similar(text: str, old: str) -> str:
    """old와 같은 줄이 가장 많은 부분"""
    lines, wanted = text.split("\n"), old.split("\n")
    common = {line.strip() for line in wanted if line.strip()}
    matches = [line.strip() in common for line in lines]
    size = len(wanted) + 2
    start = max(
        range(max(len(lines) - size, 0) + 1),
        key=lambda index: sum(matches[index : index + size]),
    )
    return "\n".join(lines[start : start + size])


def _compare(snapshot: CodeSnapshot, path: str, after: str) -> FileChange:
    before = snapshot.text_of(path)
    if before == after:
        raise ChangeError(f"{path}: 고친 코드가 원래 코드와 같습니다.")

    is_checked = _has_grammar(path) and not (
        before is not None and find_error_line(path, before)
    )
    if is_checked and (line := find_error_line(path, after)):
        nearby = after.split("\n")[max(line - 4, 0) : line + 2]
        raise ChangeError(
            f"{path}: 수정을 적용하면 {line}번째 줄에서 문법 오류가 납니다.\n"
            + "\n".join(nearby)
        )
    return FileChange(path, _diff(path, before, after), is_checked, after)


def _has_grammar(path: str) -> bool:
    return any(
        path.lower().endswith(suffix) and grammar
        for suffix, grammar in GRAMMARS.items()
    )


def _diff(path: str, before: str | None, after: str) -> str:
    lines = difflib.unified_diff(
        _split(before or ""),
        _split(after),
        "/dev/null" if before is None else f"a/{path}",
        f"b/{path}",
    )
    return "".join(
        line if line.endswith("\n") else f"{line}\n\\ No newline at end of file\n"
        for line in lines
    )


def _split(text: str) -> list[str]:
    """줄바꿈을 남긴 채 나눈다. splitlines는 \\n이 아닌 문자에서도 나눈다."""
    *lines, last = text.split("\n")
    return [f"{line}\n" for line in lines] + ([last] if last else [])
