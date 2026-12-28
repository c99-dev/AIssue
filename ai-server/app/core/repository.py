"""GitHub 저장소 식별자"""

import re
from dataclasses import dataclass
from pathlib import Path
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

    @classmethod
    def parse(cls, value: object) -> "RepositoryRef":
        """https://github.com/owner/repo 또는 owner/repo를 해석한다."""
        if not isinstance(value, str) or not value.strip():
            raise ValidationError("저장소 주소가 필요합니다.")

        path = value.strip().removeprefix(_URL_PREFIX).removesuffix("/")
        parts = path.split("/")
        if len(parts) != 2:
            raise ValidationError(
                "GitHub 저장소 형식이 아닙니다. (예: https://github.com/owner/repo)"
            )
        return cls(parts[0], parts[1].removesuffix(".git"))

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

    def path_in(self, root: Path) -> Path:
        owner, name = self.key.split("/")
        return root / owner / name

    def file_url(self, revision: str, path: str, start: int = 0, end: int = 0) -> str:
        url = f"{self.url}/blob/{quote(revision, safe='')}/{quote(path)}"
        if start:
            url += f"#L{start}" + (f"-L{end}" if end > start else "")
        return url
