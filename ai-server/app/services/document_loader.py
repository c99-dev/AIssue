"""저장소 파일을 읽어 검색 단위로 나눈다"""

import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path

from langchain_text_splitters import Language, RecursiveCharacterTextSplitter

from app.core.config import Config
from app.core.exceptions import NoSourceFilesError, RepositoryTooLargeError

logger = logging.getLogger(__name__)

# 확장자별 분할 기준. None은 언어 구분 없이 줄 단위로 나눈다.
SOURCE_LANGUAGES: dict[str, Language | None] = {
    ".py": Language.PYTHON,
    ".js": Language.JS,
    ".jsx": Language.JS,
    ".mjs": Language.JS,
    ".cjs": Language.JS,
    ".ts": Language.TS,
    ".tsx": Language.TS,
    ".java": Language.JAVA,
    ".kt": Language.KOTLIN,
    ".kts": Language.KOTLIN,
    ".c": Language.C,
    ".h": Language.C,
    ".cc": Language.CPP,
    ".cpp": Language.CPP,
    ".cxx": Language.CPP,
    ".hpp": Language.CPP,
    ".cs": Language.CSHARP,
    ".go": Language.GO,
    ".rb": Language.RUBY,
    ".php": Language.PHP,
    ".swift": Language.SWIFT,
    ".rs": Language.RUST,
    ".scala": Language.SCALA,
    ".sol": Language.SOL,
    ".vue": Language.HTML,
    ".svelte": Language.HTML,
    ".html": Language.HTML,
    ".css": None,
    ".scss": None,
    ".sql": None,
    ".sh": None,
}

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

# 테스트, 예제, 문서. com/example처럼 패키지 이름으로도 쓰는 example은 넣지 않는다.
_SUPPORTING_PATH = re.compile(
    r"(^|/)(tests?|__tests__|testdata|fixtures|e2e|specs?|examples|docs?|benchmarks?)/|"
    r"(^|/)test_|_test\.|\.(test|spec)\.|(^|/)conftest\.py$"
)

DOCUMENT_STEMS = {
    "readme": "README",
    "contributing": "CONTRIBUTING",
    "license": "LICENSE",
    "licence": "LICENSE",
    "copying": "LICENSE",
}
DOCUMENT_DIRECTORIES = ("", ".github", "docs")
MAX_DOCUMENT_CHARS = 50_000


@dataclass(frozen=True)
class CodeChunk:
    path: str
    start_line: int
    end_line: int
    content: str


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


class DocumentLoader:
    def __init__(self, config: Config):
        self._max_file_bytes = config.max_file_kb * 1024
        self._max_source_bytes = config.max_source_mb * 1024 * 1024
        self._max_source_mb = config.max_source_mb
        self._max_chunks = config.max_chunks
        self._chunk_size = config.chunk_size
        self._chunk_overlap = config.chunk_overlap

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
            chunks.extend(self.split(path, text))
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

    def split(self, path: str, text: str) -> list[CodeChunk]:
        options = {
            "chunk_size": self._chunk_size,
            "chunk_overlap": self._chunk_overlap,
            "add_start_index": True,
        }
        language = SOURCE_LANGUAGES.get(Path(path).suffix.lower())
        splitter = (
            RecursiveCharacterTextSplitter.from_language(language, **options)
            if language
            else RecursiveCharacterTextSplitter(**options)
        )

        chunks = []
        for document in splitter.create_documents([text]):
            start = document.metadata["start_index"]
            start_line = text.count("\n", 0, start) + 1
            # 분할기가 지운 첫 줄의 들여쓰기를 되돌린다.
            indent = text[text.rfind("\n", 0, start) + 1 : start]
            content = document.page_content
            if indent.isspace():
                content = indent + content
            chunks.append(
                CodeChunk(path, start_line, start_line + content.count("\n"), content)
            )
        return chunks

    def _source_files(self, root: Path) -> list[Path]:
        files = []
        for current, directories, names in os.walk(root, followlinks=False):
            directories[:] = sorted(
                name for name in directories if name.lower() not in EXCLUDED_DIRECTORIES
            )
            for name in sorted(names):
                lowered = name.lower()
                if Path(lowered).suffix in SOURCE_LANGUAGES and not lowered.endswith(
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
