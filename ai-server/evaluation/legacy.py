"""비교에 쓰려고 남겨 둔 예전 방식"""

import re
from pathlib import Path

from langchain_text_splitters import Language, RecursiveCharacterTextSplitter

from app.search.code_chunk import CodeChunk

_LANGUAGES = {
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
}


class CharacterSplitter:
    """글자 수를 기준으로 나누고 앞뒤를 겹치게 한다."""

    def __init__(self, chunk_size: int, overlap: int):
        self._options = {
            "chunk_size": chunk_size,
            "chunk_overlap": overlap,
            "add_start_index": True,
        }

    def split(self, path: str, text: str) -> list[CodeChunk]:
        language = _LANGUAGES.get(Path(path).suffix.lower())
        splitter = (
            RecursiveCharacterTextSplitter.from_language(language, **self._options)
            if language
            else RecursiveCharacterTextSplitter(**self._options)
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


def preprocess(text: str) -> str:
    """2025년 코드가 검색 문장에 하던 처리를 그대로 옮긴 것"""
    text = re.sub(r"\s+", " ", text.strip())
    return re.sub(r"[^\w\s]", "", text).lower()
