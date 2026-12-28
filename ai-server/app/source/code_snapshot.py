"""한 커밋의 코드"""

from functools import cached_property

from app.core.repository import RepositoryRef
from app.search.keyword_index import KeywordIndex
from app.source.code_chunk import CodeChunk, split_supporting


class CodeSnapshot:
    """한 커밋의 코드와 문서. 커밋은 바뀌지 않으므로 만든 뒤에 고치지 않는다."""

    def __init__(
        self,
        repository: RepositoryRef,
        commit: str,
        code: dict[str, str],
        documents: dict[str, str],
        chunks: list[CodeChunk],
    ):
        self.repository = repository
        self.commit = commit
        # 경로와 내용. 문서는 검색하지 않고 읽기만 한다.
        self.code = code
        self.documents = documents
        self.chunks = chunks
        self.main_chunks, self.supporting_chunks = split_supporting(chunks)

    @cached_property
    def main_keywords(self) -> KeywordIndex:
        return KeywordIndex(self.main_chunks)

    @cached_property
    def supporting_keywords(self) -> KeywordIndex:
        return KeywordIndex(self.supporting_chunks)

    @property
    def paths(self) -> list[str]:
        return [*self.documents, *self.code]

    def text_of(self, path: str) -> str | None:
        """이 커밋에 없는 파일이면 None이다."""
        return self.code.get(path, self.documents.get(path))

    def lines_of(self, path: str) -> list[str] | None:
        text = self.text_of(path)
        return None if text is None else text.removesuffix("\n").split("\n")

    def url_of(self, path: str, start: int = 0, end: int = 0) -> str:
        return self.repository.file_url(self.commit, path, start, end)
