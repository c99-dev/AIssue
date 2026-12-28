"""분석할 이슈"""

import re
from dataclasses import dataclass, field

MAX_BODY_CHARS = 12_000
MAX_COMMENT_CHARS = 1_500
MAX_COMMENTS_CHARS = 8_000
_HIDDEN = re.compile(r"<!--.*?-->", re.DOTALL)


@dataclass(frozen=True)
class Comment:
    author: str
    body: str
    is_maintainer: bool = False


@dataclass(frozen=True)
class Issue:
    title: str
    body: str = ""
    comments: list[Comment] = field(default_factory=list)

    @property
    def short_body(self) -> str:
        """화면에 보이지 않는 이슈 양식의 안내를 빼고, 긴 로그를 붙인 본문은 앞부분만 쓴다."""
        return _HIDDEN.sub("", self.body).strip()[:MAX_BODY_CHARS]

    def main_comments(self) -> list[Comment]:
        """길이 상한 안에서 관리자의 댓글과 최근 댓글을 먼저 고른다. 순서는 그대로 둔다."""
        by_priority = sorted(
            range(len(self.comments)),
            key=lambda index: (not self.comments[index].is_maintainer, -index),
        )
        chosen, length = [], 0
        for index in by_priority:
            length += min(len(self.comments[index].body), MAX_COMMENT_CHARS)
            if length > MAX_COMMENTS_CHARS:
                break
            chosen.append(index)
        return [self.comments[index] for index in sorted(chosen)]
