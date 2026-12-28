"""저장소 파일을 읽어 검색 단위로 나눈다"""

import logging
import os
from pathlib import Path

from app.core.config import Config
from app.core.exceptions import NoSourceFilesError, RepositoryTooLargeError
from app.indexing.code_splitter import GRAMMARS, CodeSplitter
from app.search.code_chunk import CodeChunk, is_supporting

logger = logging.getLogger(__name__)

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
    def __init__(self, config: Config, splitter: CodeSplitter | None = None):
        self._max_file_bytes = config.max_file_kb * 1024
        self._max_source_bytes = config.max_source_mb * 1024 * 1024
        self._max_source_mb = config.max_source_mb
        self._max_chunks = config.max_chunks
        self._splitter = splitter or CodeSplitter(config.chunk_size)

    def load_chunks(
        self, root: Path, max_source_mb: int | None = None
    ) -> list[CodeChunk]:
        """저장소의 소스 파일을 모두 읽어 분할한다.

        서버 상한은 모든 코드에 적용하고, 요청한 쪽이 정한 max_source_mb는
        테스트와 예제를 뺀 코드에만 적용한다.
        """
        chunks: list[CodeChunk] = []
        total_bytes = main_bytes = 0
        for file in self._source_files(root):
            text = self._read_text(file)
            if text is None:
                continue
            path = file.relative_to(root).as_posix()
            size = len(text.encode("utf-8"))
            total_bytes += size
            if not is_supporting(path):
                main_bytes += size
            if total_bytes > self._max_source_bytes:
                raise RepositoryTooLargeError(
                    f"코드가 {self._max_source_mb}MB를 넘어 분석할 수 없습니다."
                )
            if max_source_mb and main_bytes > max_source_mb * 1024 * 1024:
                raise RepositoryTooLargeError(
                    f"테스트와 예제를 뺀 코드가 {max_source_mb}MB를 넘어 "
                    "분석할 수 없습니다."
                )
            chunks.extend(self._splitter.split(path, text))
            if len(chunks) > self._max_chunks:
                raise RepositoryTooLargeError(
                    f"코드 조각이 {self._max_chunks:,}개를 넘어 분석할 수 없습니다."
                )

        if not chunks:
            raise NoSourceFilesError("분석할 수 있는 코드 파일이 없습니다.")
        logger.info("코드 조각 %d개를 만들었습니다.", len(chunks))
        return chunks

    def load_documents(self, root: Path) -> dict[str, dict[str, str]]:
        """질의응답에 쓸 README, CONTRIBUTING, LICENSE를 읽는다."""
        documents: dict[str, dict[str, str]] = {}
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
                text = self._read_text(path)
                if text:
                    documents[kind] = {
                        "path": path.relative_to(root).as_posix(),
                        "content": text[:MAX_DOCUMENT_CHARS],
                    }
        return documents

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
        # 심볼릭 링크를 따라가면 저장소 밖의 서버 파일이 인덱스에 들어갈 수 있다.
        if path.is_symlink() or not path.is_file():
            return None
        if path.stat().st_size > self._max_file_bytes:
            return None
        data = path.read_bytes()
        if b"\0" in data:
            return None
        return data.decode("utf-8", errors="replace").replace("\r\n", "\n")
