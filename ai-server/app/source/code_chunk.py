"""검색 단위로 나눈 코드 조각"""

import re
from dataclasses import dataclass

# 테스트, 예제, 문서. com/example처럼 패키지 이름으로도 쓰는 example은 넣지 않는다.
_SUPPORTING_PATH = re.compile(
    r"(^|/)(tests?|__tests__|testdata|fixtures|e2e|specs?|examples|docs?|benchmarks?)/|"
    r"(^|/)test_|_test\.|\.(test|spec)\.|(^|/)conftest\.py$"
)


@dataclass(frozen=True)
class CodeChunk:
    path: str
    start_line: int
    end_line: int
    content: str
    # 조각을 감싼 클래스와 함수. (HelpFormatter.write_dl)
    scope: str = ""

    @property
    def title(self) -> str:
        return f"{self.path} {self.scope}".rstrip()


def chunk_content(lines: list[str], start: int, end: int, max_chars: int) -> str:
    """start번째 줄부터 end번째 줄까지. 상한보다 긴 줄은 사람이 쓴 코드가 아니라서 자른다."""
    return "\n".join(line[:max_chars] for line in lines[start - 1 : end])


def is_supporting(path: str) -> bool:
    """테스트, 예제, 문서에 든 코드인지 확인한다."""
    return bool(_SUPPORTING_PATH.search(path.lower()))


def split_supporting(
    chunks: list[CodeChunk],
) -> tuple[list[CodeChunk], list[CodeChunk]]:
    """임베딩할 코드와 키워드로만 찾을 테스트·예제를 나눈다.

    테스트와 예제는 저장소의 절반을 넘기도 하지만 이슈를 고칠 때 찾는 코드인 경우가
    드물어 임베딩 비용을 쓰지 않는다. 그런 코드만 있는 저장소는 모두 임베딩한다.
    """
    main = [chunk for chunk in chunks if not is_supporting(chunk.path)]
    rest = [chunk for chunk in chunks if is_supporting(chunk.path)]
    return (main, rest) if main else (rest, [])
