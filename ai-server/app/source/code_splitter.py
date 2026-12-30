"""코드를 함수와 클래스 단위로 나눈다

파일을 빈틈이나 겹침 없이 줄 단위로 나눠 조각을 이으면 원래 파일이 된다.
"""

import re
from dataclasses import dataclass
from itertools import accumulate

from tree_sitter import Node, Tree

from app.source.code_chunk import CodeChunk, chunk_content
from app.source.syntax import parse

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
class Definition:
    """start와 end는 0부터 센 첫 줄과 마지막 줄이다."""

    name: str
    start: int
    end: int

    def contains(self, row: int) -> bool:
        return self.start <= row <= self.end


@dataclass(frozen=True)
class _Outline:
    """줄 사이마다 나누기 나쁜 정도와 파일에 있는 정의

    costs[i]는 i번째 줄 앞에서 나눌 때의 값이다. 감싼 구문이 많을수록 크다.
    """

    costs: list[int]
    definitions: list[Definition]


def find_definitions(path: str, text: str) -> list[Definition]:
    """여러 줄에 걸친 함수와 클래스. 먼저 시작한 것부터 돌려준다."""
    source = text.encode("utf-8")
    tree = parse(path, source)
    lines = text.removesuffix("\n").split("\n")
    return _read_tree(tree, source, lines).definitions if tree else []


class CodeSplitter:
    def __init__(self, max_chars: int):
        self._max_chars = max_chars

    def split(self, path: str, text: str) -> list[CodeChunk]:
        lines = text.removesuffix("\n").split("\n")
        source = text.encode("utf-8")
        tree = parse(path, source)
        outline = _read_tree(tree, source, lines) if tree else _outline(lines)
        offsets = [
            0,
            *accumulate(min(len(line), self._max_chars) + 1 for line in lines),
        ]

        chunks = []
        ranges = self._ranges(offsets, outline.costs)
        for start, end in _join_short(ranges, offsets):
            content = chunk_content(lines, start + 1, end, self._max_chars)
            if content.strip():
                scope = _scope(outline.definitions, start)
                chunks.append(CodeChunk(path, start + 1, end, content, scope))
        return chunks

    def _ranges(self, offsets: list[int], costs: list[int]) -> list[tuple[int, int]]:
        """가장 바깥 경계에서 먼저 나누고, 상한보다 큰 부분만 안쪽 경계에서 다시 나눈다.

        수천 겹으로 감싼 파일도 있어 재귀로 나누지 않는다.
        """

        def fits(first: int, last: int) -> bool:
            return offsets[last] - offsets[first] <= self._max_chars

        ranges: list[tuple[int, int]] = []
        can_extend = False
        # None은 안쪽을 다 나눴다는 표시다. 바깥의 다음 부분을 안쪽 조각에 합치지 않는다.
        pending: list[tuple[int, int] | None] = [(0, len(costs))]
        while pending:
            part = pending.pop()
            if part is None:
                can_extend = False
                continue
            first, last = part
            if fits(first, last) and can_extend and fits(ranges[-1][0], last):
                # 짧은 이웃은 합쳐 import나 한 줄 함수만 든 조각을 줄인다.
                ranges[-1] = (ranges[-1][0], last)
            elif fits(first, last) or last - first == 1:
                ranges.append(part)
                can_extend = fits(first, last)
            else:
                lowest = min(costs[first + 1 : last])
                cuts = [n for n in range(first + 1, last) if costs[n] == lowest]
                parts = zip([first, *cuts], [*cuts, last], strict=True)
                pending += [None, *reversed(list(parts))]
                can_extend = False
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


def _read_tree(tree: Tree, source: bytes, lines: list[str]) -> _Outline:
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
                definitions.append(Definition(name, start, end))
    return _outline(lines, list(accumulate(changes)), leading, definitions)


def _outline(
    lines: list[str],
    depths: list[int] | None = None,
    leading: set[int] = frozenset(),
    definitions: list[Definition] = (),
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


def _scope(definitions: list[Definition], start: int) -> str:
    """조각보다 앞에서 시작해 조각을 감싼 정의의 이름. 조각만 봐서는 알 수 없다."""
    names = [item.name for item in definitions if item.start < start <= item.end]
    return ".".join(dict.fromkeys(names))
