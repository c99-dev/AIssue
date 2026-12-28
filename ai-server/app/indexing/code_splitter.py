"""코드를 함수와 클래스 단위로 나눈다

파일을 빈틈이나 겹침 없이 줄 단위로 나눠 조각을 이으면 원래 파일이 된다.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from functools import cache
from itertools import accumulate
from pathlib import Path

import tree_sitter_c
import tree_sitter_c_sharp
import tree_sitter_cpp
import tree_sitter_go
import tree_sitter_java
import tree_sitter_javascript
import tree_sitter_kotlin
import tree_sitter_php
import tree_sitter_python
import tree_sitter_ruby
import tree_sitter_rust
import tree_sitter_typescript
from tree_sitter import Language, Node, Parser

from app.search.code_chunk import CodeChunk

# 확장자별 문법. None은 문법 없이 들여쓰기를 보고 나눈다.
GRAMMARS: dict[str, Callable[[], object] | None] = {
    ".py": tree_sitter_python.language,
    ".js": tree_sitter_javascript.language,
    ".jsx": tree_sitter_javascript.language,
    ".mjs": tree_sitter_javascript.language,
    ".cjs": tree_sitter_javascript.language,
    ".ts": tree_sitter_typescript.language_typescript,
    ".tsx": tree_sitter_typescript.language_tsx,
    ".java": tree_sitter_java.language,
    ".kt": tree_sitter_kotlin.language,
    ".kts": tree_sitter_kotlin.language,
    ".c": tree_sitter_c.language,
    # C와 C++이 함께 쓰는 확장자다. C++ 문법은 C 헤더도 대부분 읽는다.
    ".h": tree_sitter_cpp.language,
    ".cc": tree_sitter_cpp.language,
    ".cpp": tree_sitter_cpp.language,
    ".cxx": tree_sitter_cpp.language,
    ".hpp": tree_sitter_cpp.language,
    ".cs": tree_sitter_c_sharp.language,
    ".go": tree_sitter_go.language,
    ".rb": tree_sitter_ruby.language,
    ".php": tree_sitter_php.language_php,
    ".rs": tree_sitter_rust.language,
    ".swift": None,
    ".scala": None,
    ".sol": None,
    ".vue": None,
    ".svelte": None,
    ".html": None,
    ".css": None,
    ".scss": None,
    ".sql": None,
    ".sh": None,
}

# 이름이 있는 정의로 볼 구문
_DEFINITION = re.compile(
    r"(definition|declaration|declarator|specifier|_item|_spec)$|"
    r"^(class|module|method|singleton_method|function_expression)$"
)
# 바로 뒤의 정의를 설명하는 구문
_LEADING = re.compile(r"comment|^attribute_item$|^decorator$")
_CLOSING_LINE = re.compile(r"\s*(?:[)\]}]|</|end\b)")
# 다른 경계가 하나도 없을 때만 고르게 하는 값
_AWKWARD_COST = 1_000_000
# 이보다 짧은 조각은 함수의 첫 줄만 남은 것처럼 혼자서는 뜻을 알기 어렵다.
_MIN_CHARS = 200


@dataclass(frozen=True)
class _Definition:
    name: str
    start: int
    end: int


@dataclass(frozen=True)
class _Outline:
    """줄 사이마다 나누기 나쁜 정도와 파일에 있는 정의

    costs[i]는 i번째 줄 앞에서 나눌 때의 값이다. 감싼 구문이 많을수록 크다.
    """

    costs: list[int]
    definitions: list[_Definition]


class CodeSplitter:
    def __init__(self, max_chars: int):
        self._max_chars = max_chars

    def split(self, path: str, text: str) -> list[CodeChunk]:
        # 한 줄이 상한보다 길면 사람이 쓴 코드가 아니라서 앞부분만 둔다.
        lines = [
            line[: self._max_chars] for line in text.removesuffix("\n").split("\n")
        ]
        grammar = GRAMMARS.get(Path(path).suffix.lower())
        outline = _parse(grammar, text, lines) if grammar else _outline(lines)
        offsets = [0, *accumulate(len(line) + 1 for line in lines)]

        chunks = []
        ranges = self._ranges(offsets, outline.costs, 0, len(lines))
        for start, end in _join_short(ranges, offsets):
            content = "\n".join(lines[start:end])
            if content.strip():
                scope = _scope(outline.definitions, start)
                chunks.append(CodeChunk(path, start + 1, end, content, scope))
        return chunks

    def _ranges(
        self, offsets: list[int], costs: list[int], start: int, end: int
    ) -> list[tuple[int, int]]:
        """가장 바깥 경계에서 먼저 나누고, 상한보다 큰 부분만 안쪽 경계에서 다시 나눈다."""

        def fits(first: int, last: int) -> bool:
            return offsets[last] - offsets[first] <= self._max_chars

        if fits(start, end) or end - start == 1:
            return [(start, end)]
        lowest = min(costs[start + 1 : end])
        cuts = [line for line in range(start + 1, end) if costs[line] == lowest]

        ranges: list[tuple[int, int]] = []
        can_extend = False
        for first, last in zip([start, *cuts], [*cuts, end], strict=True):
            if not fits(first, last):
                ranges += self._ranges(offsets, costs, first, last)
                can_extend = False
            elif can_extend and fits(ranges[-1][0], last):
                # 짧은 이웃은 합쳐 import나 한 줄 함수만 든 조각을 줄인다.
                ranges[-1] = (ranges[-1][0], last)
            else:
                ranges.append((first, last))
                can_extend = True
        return ranges


def _join_short(
    ranges: list[tuple[int, int]], offsets: list[int]
) -> list[tuple[int, int]]:
    """짧은 조각을 뒤 조각에 붙인다. 마지막 조각은 앞에 붙인다."""

    def is_short(item: tuple[int, int]) -> bool:
        return offsets[item[1]] - offsets[item[0]] < _MIN_CHARS

    joined: list[tuple[int, int]] = []
    for item in ranges:
        if joined and (is_short(joined[-1]) or (item == ranges[-1] and is_short(item))):
            joined[-1] = (joined[-1][0], item[1])
        else:
            joined.append(item)
    return joined


@cache
def _language(grammar: Callable[[], object]) -> Language:
    return Language(grammar())


def _parse(grammar: Callable[[], object], text: str, lines: list[str]) -> _Outline:
    source = text.encode("utf-8")
    tree = Parser(_language(grammar)).parse(source)
    # 여러 줄에 걸친 구문의 시작과 끝만 적고 마지막에 더해 줄마다의 깊이를 구한다.
    changes = [0] * (len(lines) + 1)
    leading: set[int] = set()
    definitions = []
    pending = [tree.root_node]
    while pending:
        for child in pending.pop().children:
            start, end = child.start_point.row, _last_row(child)
            if (
                _LEADING.search(child.type)
                and not lines[start][: child.start_point.column].strip()
            ):
                leading.update(range(start, end + 1))
            if end == start:
                continue
            changes[start + 1] += 1
            changes[end + 1] -= 1
            pending.append(child)
            if name := _definition_name(child, source):
                definitions.append(_Definition(name, start, end))
    return _outline(lines, list(accumulate(changes)), leading, definitions)


def _outline(
    lines: list[str],
    depths: list[int] | None = None,
    leading: set[int] = frozenset(),
    definitions: list[_Definition] = (),
) -> _Outline:
    """나누기 나쁜 정도를 구한다. depths가 없으면 들여쓰기를 깊이로 쓴다."""
    costs = []
    indent = 0
    for number, line in enumerate(lines):
        if line.strip():
            indent = len(line.expandtabs(4)) - len(line.expandtabs(4).lstrip())
        depth = depths[number] if depths else indent
        # 빈 줄과 닫는 괄호는 앞 조각에, 설명하는 주석은 뒤의 코드에 붙인다.
        is_awkward = (
            not line.strip() or _CLOSING_LINE.match(line) or number - 1 in leading
        )
        costs.append(depth + (_AWKWARD_COST if is_awkward else 0))
    return _Outline(costs, sorted(definitions, key=lambda item: item.start))


def _last_row(node: Node) -> int:
    """구문이 끝나는 줄. 줄바꿈까지 포함하는 구문은 다음 줄 맨 앞에서 끝난다."""
    row, column = node.end_point
    return row - 1 if column == 0 and row > node.start_point.row else row


def _definition_name(node: Node, source: bytes) -> str | None:
    if not _DEFINITION.search(node.type):
        return None
    # Rust의 impl은 type에, C와 C++의 함수는 declarator 안에 이름이 있다.
    name = node.child_by_field_name("name") or node.child_by_field_name("type")
    if node.type == "function_definition" and (
        declarator := node.child_by_field_name("declarator")
    ):
        name = declarator
        while inner := name.child_by_field_name("declarator"):
            name = inner
    elif node.type != "impl_item" and not node.child_by_field_name("name"):
        return None
    if name is None or name.start_point.row != name.end_point.row:
        return None
    return source[name.start_byte : name.end_byte].decode("utf-8", errors="replace")


def _scope(definitions: list[_Definition], start: int) -> str:
    """조각보다 앞에서 시작해 조각을 감싼 정의의 이름. 조각만 봐서는 알 수 없다."""
    names = [item.name for item in definitions if item.start < start <= item.end]
    return ".".join(dict.fromkeys(names))
