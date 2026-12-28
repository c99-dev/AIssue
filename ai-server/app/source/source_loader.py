"""저장소에서 코드와 문서를 읽는다"""

import os
from pathlib import Path

from app.core.config import Config
from app.core.exceptions import NoSourceFilesError, RepositoryTooLargeError
from app.source.syntax import GRAMMARS

EXCLUDED_DIRECTORIES = {
    ".git",
    ".next",
    ".venv",
    "__pycache__",
    "bower_components",
    "build",
    "coverage",
    "dist",
    "node_modules",
    "out",
    "target",
    "third_party",
    "vendor",
    "venv",
}
EXCLUDED_SUFFIXES = (".min.js", ".min.css", ".bundle.js")

DOCUMENT_STEMS = {
    "readme": "README",
    "contributing": "CONTRIBUTING",
    "license": "LICENSE",
    "licence": "LICENSE",
    "copying": "LICENSE",
}
DOCUMENT_DIRECTORIES = ("", ".github", "docs")
MAX_DOCUMENT_CHARS = 50_000


class SourceLoader:
    def __init__(self, config: Config):
        self._max_file_bytes = config.max_file_kb * 1024
        self._max_source_mb = config.max_source_mb

    def load_code(self, root: Path) -> dict[str, str]:
        """소스 파일의 경로와 내용을 돌려준다."""
        files = {}
        total_bytes = 0
        for file in self._source_files(root):
            text = self._read_text(file)
            if text is None or not text.strip():
                continue
            total_bytes += len(text.encode("utf-8"))
            if total_bytes > self._max_source_mb * 1024 * 1024:
                raise RepositoryTooLargeError(
                    f"코드가 {self._max_source_mb}MB를 넘어 분석할 수 없습니다."
                )
            files[file.relative_to(root).as_posix()] = text
        if not files:
            raise NoSourceFilesError("분석할 수 있는 코드 파일이 없습니다.")
        return files

    def load_documents(self, root: Path) -> dict[str, str]:
        """README, CONTRIBUTING, LICENSE의 경로와 내용을 돌려준다."""
        documents: dict[str, tuple[str, str]] = {}
        for directory in DOCUMENT_DIRECTORIES:
            folder = root / directory
            if folder.is_symlink() or not folder.is_dir():
                continue
            # README.de.md 같은 번역본보다 README.md를 먼저 고른다.
            for path in sorted(
                folder.iterdir(), key=lambda item: (item.name.count("."), item.name)
            ):
                kind = DOCUMENT_STEMS.get(path.name.split(".")[0].lower())
                if not kind or kind in documents:
                    continue
                if text := self._read_text(path):
                    name = path.relative_to(root).as_posix()
                    documents[kind] = (name, text[:MAX_DOCUMENT_CHARS])
        return dict(documents.values())

    def _source_files(self, root: Path) -> list[Path]:
        files = []
        for current, directories, names in os.walk(root, followlinks=False):
            directories[:] = sorted(
                name for name in directories if name.lower() not in EXCLUDED_DIRECTORIES
            )
            for name in sorted(names):
                lowered = name.lower()
                if Path(lowered).suffix in GRAMMARS and not lowered.endswith(
                    EXCLUDED_SUFFIXES
                ):
                    files.append(Path(current) / name)
        return files

    def _read_text(self, path: Path) -> str | None:
        # 심볼릭 링크를 따라가면 저장소 밖의 서버 파일을 읽을 수 있다.
        if path.is_symlink() or not path.is_file():
            return None
        if path.stat().st_size > self._max_file_bytes:
            return None
        data = path.read_bytes()
        if b"\0" in data:
            return None
        return data.decode("utf-8", errors="replace").replace("\r\n", "\n")
