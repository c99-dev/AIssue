"""AI가 짚은 위치를 PR이 실제로 고친 위치와 비교한다"""

import re
from statistics import mean

from app.source.code_chunk import CodeChunk
from app.source.code_snapshot import CodeSnapshot

_HUNK = re.compile(r"^@@ -(\d+)")


def changes_of(snapshot: CodeSnapshot, patches: dict[str, str]) -> dict[str, set[int]]:
    return {
        path: changed_lines(patch, snapshot.lines_of(path) or [])
        for path, patch in patches.items()
    }


def changed_lines(patch: str, lines: list[str]) -> set[int]:
    """PR이 바꾼 자리를 고치기 전 파일의 줄 번호로 돌려준다.

    줄을 더하기만 한 곳은 바로 앞줄로 표시한다. PR을 만든 뒤 기준 브랜치가 바뀌어 줄
    번호가 밀릴 수 있어, diff에 적힌 원래 코드를 파일에서 찾아 맞춘다.
    """
    changed: set[int] = set()
    for hunk in re.split(r"^(?=@@ )", patch, flags=re.MULTILINE)[1:]:
        header, *body = hunk.splitlines()
        original = [line[1:] for line in body if line[:1] in (" ", "-")]
        start = _nearest(lines, original, int(_HUNK.match(header)[1]))
        number = start
        for line in body:
            if line.startswith("+"):
                changed.add(max(number - 1, 1))
            elif line[:1] in (" ", "-"):
                if line.startswith("-"):
                    changed.add(number)
                number += 1
    return changed


def _nearest(lines: list[str], block: list[str], expected: int) -> int:
    """block과 같은 코드가 있는 곳 중 expected에 가장 가까운 줄 번호"""
    found = [
        start + 1
        for start in range(len(lines) - len(block) + 1)
        if block and lines[start : start + len(block)] == block
    ]
    return min(found, key=lambda start: abs(start - expected), default=expected)


def locations_of(chunks: list[CodeChunk]) -> list[dict]:
    return [
        {
            "path": chunk.path,
            "start_line": chunk.start_line,
            "end_line": chunk.end_line,
        }
        for chunk in chunks
    ]


def judge_chunks(chunks: list[CodeChunk], changes: dict[str, set[int]]) -> dict:
    files = list(dict.fromkeys(chunk.path for chunk in chunks))
    return judge(files, locations_of(chunks), changes)


def judge(
    files: list[str], locations: list[dict], changes: dict[str, set[int]]
) -> dict:
    """고친 파일을 몇 번째로 짚었는지, 고친 줄이 든 코드를 보여 줬는지 판정한다."""
    return {
        "file_rank": next(
            (rank for rank, path in enumerate(files, start=1) if path in changes), None
        ),
        "shows_changed_line": any(
            item["start_line"] <= line <= item["end_line"]
            for item in locations
            for line in changes.get(item["path"], ())
        ),
        "shown_lines": sum(
            item["end_line"] - item["start_line"] + 1 for item in locations
        ),
    }


def summarize(results: list[dict]) -> dict:
    ranks = [result["file_rank"] for result in results]
    return {
        "cases": len(results),
        "first_file_correct": sum(rank == 1 for rank in ranks),
        "file_found": sum(rank is not None for rank in ranks),
        "changed_line_shown": sum(result["shows_changed_line"] for result in results),
        "shown_lines": round(mean(result["shown_lines"] for result in results)),
    }
