"""GitHub 저장소 식별자"""

import re
from dataclasses import dataclass
from urllib.parse import quote

from .exceptions import ValidationError

_OWNER = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{0,38}")
_NAME = re.compile(r"[A-Za-z0-9._-]{1,100}")
_URL_PREFIX = "https://github.com/"


@dataclass(frozen=True)
class RepositoryRef:
    """소유자와 이름으로 구분하는 저장소.

    이름만 쓰면 facebook/react와 someone/react의 인덱스와 상태가 섞인다.
    """

    owner: str
    name: str

    def __post_init__(self):
        if (
            not _OWNER.fullmatch(self.owner)
            or not _NAME.fullmatch(self.name)
            or self.name in (".", "..")
        ):
            raise ValidationError(
                "GitHub 저장소 형식이 아닙니다. (예: https://github.com/owner/repo)"
            )

    @property
    def full_name(self) -> str:
        return f"{self.owner}/{self.name}"

    @property
    def key(self) -> str:
        """GitHub은 대소문자를 구분하지 않으므로 소문자로 통일한 키"""
        return self.full_name.lower()

    @property
    def url(self) -> str:
        return f"{_URL_PREFIX}{self.full_name}"

    def file_url(self, revision: str, path: str, start: int = 0, end: int = 0) -> str:
        url = f"{self.url}/blob/{quote(revision, safe='')}/{quote(path)}"
        if start:
            url += f"#L{start}" + (f"-L{end}" if end > start else "")
        return url
