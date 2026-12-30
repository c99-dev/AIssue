"""수정안이 영향을 줄 수 있는 코드를 찾는다

모델에게 영향을 살펴보라고만 하면 무엇을 봐야 하는지부터 놓친다. 고친 클래스, 고친
함수를 쓰는 곳, 새 코드가 부르는 함수, 고친 줄과 비슷한 다른 코드, 기존 테스트는 코드에서
바로 알 수 있으므로 찾아서 준다.
"""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from difflib import SequenceMatcher
from pathlib import PurePosixPath

from app.generation.code_changes import FileChange
from app.search.code_search import CodeSearch
from app.source.code_chunk import CodeChunk, is_supporting
from app.source.code_snapshot import CodeSnapshot
from app.source.code_splitter import Definition, find_definitions
from app.source.syntax import find_names

MAX_USES = 20
MAX_DEFINITIONS = 3
MAX_SIMILAR = 3
MAX_TESTS = 4
MAX_LINE_CHARS = 160
# 고친 줄을 감싼 클래스나 함수가 이보다 길면 안쪽 정의나 고친 줄의 둘레만 보여 준다.
MAX_REGION_LINES = 500
NEARBY_LINES = 40

_WORD = re.compile(r"[A-Za-z_]\w{2,}")
# 함수, 클래스, 파일 맨 바깥의 값을 정의하는 줄. 언어를 가리지 않고 이름 앞의 낱말로 찾는다.
_DEFINED_NAME = re.compile(
    r"^[ \t]*(?:[\w@]+[ \t]+)*?"
    r"(?:def|class|func|function|fn|fun|type|struct|interface|enum|const|let|var|val)"
    r"[ \t]+(?:\([^)\n]*\)[ \t]*)?(\w+)|^(\w+)[ \t]*(?::[^=\n]+)?=(?!=)",
    re.MULTILINE,
)


@dataclass(frozen=True)
class Region:
    """함께 읽어야 하는 부분. 줄은 고치기 전 코드에서 1부터 센다."""

    path: str
    start_line: int
    end_line: int
    # 고치기 전과 뒤가 함께 보이는 코드
    diff: str

    def overlaps(self, chunk: CodeChunk) -> bool:
        return (
            self.path == chunk.path
            and chunk.start_line <= self.end_line
            and self.start_line <= chunk.end_line
        )


@dataclass(frozen=True)
class Impact:
    # 고친 줄을 감싼 클래스나 함수
    regions: list[Region]
    # 새 코드가 부르는 함수나 쓰는 값을 정의한 코드
    definitions: list[CodeChunk]
    # 고친 함수와 클래스의 이름과, 그 이름이 나오는 줄
    names: list[str]
    uses: list[str]
    tests: list[CodeChunk]
    # 고친 줄과 비슷한 다른 곳. 같은 원인이 남아 있을 수 있다.
    similar: list[CodeChunk]
    # 고친 파일에 없다가 수정안에 처음 나온 이름. import를 빠뜨렸을 수 있다.
    new_names: list[str]


def find_impact(
    snapshot: CodeSnapshot, search: CodeSearch, title: str, changes: list[FileChange]
) -> Impact:
    regions: list[Region] = []
    names: list[str] = []
    new_names: list[str] = []
    added_words: list[str] = []
    old_lines: list[str] = []
    for change in changes:
        before = snapshot.text_of(change.path) or ""
        edits = _edits(before, change.text)
        old = find_definitions(change.path, before) if before else []
        new = find_definitions(change.path, change.text)
        names += _changed_names(old, new, edits)
        new_names += sorted(
            find_names(change.path, change.text) - find_names(change.path, before)
        )
        lines, new_lines = _lines(before), _lines(change.text)
        regions += [
            Region(change.path, start, end, _show_edits(lines, new_lines, start, end))
            for start, end in _spans(lines, old, edits)
        ]
        for removed, added in edits:
            # 줄을 더하기만 했으면 그 앞뒤 줄로 비슷한 곳을 찾는다.
            old_lines += (
                lines[removed.start : removed.stop]
                or lines[max(removed.start - 2, 0) : removed.start + 2]
            )
            for line in new_lines[added.start : added.stop]:
                added_words += _WORD.findall(line)

    names = list(dict.fromkeys(names))
    files = " ".join(PurePosixPath(change.path).stem for change in changes)
    return Impact(
        regions=regions,
        definitions=_definitions(snapshot, list(dict.fromkeys(added_words)), regions),
        similar=_similar(snapshot, "\n".join(old_lines), regions),
        names=names,
        uses=[use for name in names for use in _uses(snapshot, name)][:MAX_USES],
        tests=search.search_tests(
            snapshot, f"{files} {title}", emphasis=" ".join(names), top_k=MAX_TESTS
        ),
        new_names=list(dict.fromkeys(new_names)),
    )


def _edits(before: str, after: str) -> list[tuple[range, range]]:
    """고치기 전과 뒤에서 달라진 줄. 줄은 0부터 센다."""
    matcher = SequenceMatcher(None, before.split("\n"), after.split("\n"))
    return [
        (range(i1, i2), range(j1, j2))
        for tag, i1, i2, j1, j2 in matcher.get_opcodes()
        if tag != "equal"
    ]


def _changed_names(
    old: list[Definition], new: list[Definition], edits: list[tuple[range, range]]
) -> list[str]:
    """고친 줄을 감싼 가장 안쪽 정의의 이름.

    새로 더한 함수는 아직 쓰는 곳이 없으므로 그것을 감싼 클래스를 고친 것으로 본다.
    """
    known = {definition.name for definition in old}
    names = []
    for removed, added in edits:
        definitions, row = (old, removed.start) if removed else (new, added.start)
        enclosing = _enclosing(definitions, row)
        names += [item.name for item in enclosing if item.name in known][:1]
    return names


def _lines(text: str) -> list[str]:
    return text.removesuffix("\n").split("\n") if text else []


def _spans(
    lines: list[str], definitions: list[Definition], edits: list
) -> list[tuple[int, int]]:
    """고친 줄을 감싼 가장 큰 정의. 고친 메서드의 동작을 다른 메서드가 정하기도 한다."""
    if not lines:
        # 새 파일에는 고치기 전의 줄이 없다.
        return [(1, 0)]
    found = []
    for removed, _ in edits:
        # 줄을 더하기만 했으면 바로 앞 줄이 든 정의를 본다.
        first = removed.start if removed else max(removed.start - 1, 0)
        fitting = [
            item
            for item in _enclosing(definitions, first)
            if item.end - item.start < MAX_REGION_LINES
        ]
        start, end = (
            (fitting[-1].start + 1, fitting[-1].end + 1)
            if fitting
            else (first + 1 - NEARBY_LINES, first + 1 + NEARBY_LINES)
        )
        found.append((max(start, 1), min(max(end, removed.stop), len(lines))))

    spans: list[tuple[int, int]] = []
    for start, end in sorted(found):
        if spans and start <= spans[-1][1] + 1:
            start, end = spans[-1][0], max(end, spans[-1][1])
            spans.pop()
        spans.append((start, end))
    return spans


def _show_edits(before: list[str], after: list[str], start: int, end: int) -> str:
    """고친 곳을 감싼 코드 전체에 지운 줄은 -, 더한 줄은 +로 표시한다.

    짧은 diff만 보면 앞의 분기에 막혀 닿지 않는 자리에 넣은 코드를 알아보기 어렵다.
    표시를 줄 번호에 붙이는 것은 코드 앞에 붙이면 모델이 들여쓰기로 옮겨 적기 때문이다.
    """
    shown = []
    matcher = SequenceMatcher(None, before, after)
    for tag, i1, i2, j1, j2 in matcher.get_opcodes():
        sign = "" if tag == "equal" else "-"
        rows = range(max(i1, start - 1), min(i2, end))
        shown += [f"{sign}{row + 1}\t{before[row]}" for row in rows]
        if tag != "equal" and start - 1 <= i1 <= end:
            shown += [f"+\t{line}" for line in after[j1:j2]]
    return "\n".join(shown)


def _enclosing(definitions: list[Definition], row: int) -> list[Definition]:
    """줄을 감싼 정의. 안쪽부터 돌려준다."""
    return [item for item in reversed(definitions) if item.contains(row)]


def _definitions(
    snapshot: CodeSnapshot, words: list[str], regions: list[Region]
) -> list[CodeChunk]:
    """이름을 정의한 조각. 흔한 이름은 어느 것인지 알 수 없어 뺀다."""
    found: dict[str, list[CodeChunk]] = {word: [] for word in words}
    for chunk in snapshot.main_chunks:
        for match in _DEFINED_NAME.finditer(chunk.content):
            name = match[1] or match[2]
            if name in found and chunk not in found[name]:
                found[name].append(chunk)
    chosen = [
        chunk
        for chunks in found.values()
        if len(chunks) <= MAX_DEFINITIONS
        for chunk in chunks
        if not any(region.overlaps(chunk) for region in regions)
    ]
    return list(dict.fromkeys(chosen))[:MAX_DEFINITIONS]


def _similar(
    snapshot: CodeSnapshot, old_code: str, regions: list[Region]
) -> list[CodeChunk]:
    found = snapshot.main_keywords.search(old_code, MAX_SIMILAR * 4)
    chunks = [snapshot.main_chunks[index] for index in found]
    return [
        chunk
        for chunk in chunks
        if not any(region.overlaps(chunk) for region in regions)
    ][:MAX_SIMILAR]


def _uses(snapshot: CodeSnapshot, name: str) -> Iterator[str]:
    """테스트와 예제를 뺀 코드에서 이름이 나오는 줄"""
    word = re.compile(rf"(?<!\w){re.escape(name)}(?!\w)")
    for path, text in snapshot.code.items():
        if is_supporting(path) or name not in text:
            continue
        for number, line in enumerate(text.split("\n"), start=1):
            if word.search(line):
                yield f"{path}:{number}: {line.strip()[:MAX_LINE_CHARS]}"
