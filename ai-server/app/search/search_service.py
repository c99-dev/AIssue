"""저장소 코드 검색"""

from app.core.config import Config
from app.core.repository import RepositoryRef
from app.search.code_index import CodeIndex, SearchHit
from app.search.embedder import CodeEmbedder
from app.search.index_store import IndexStore
from app.usage.ai_task import AiTask


class SearchService:
    def __init__(self, config: Config, embedder: CodeEmbedder, store: IndexStore):
        self._top_k = config.search_top_k
        self._hybrid = config.search_mode == "hybrid"
        self._embedder = embedder
        self._store = store

    def open(self, repository: RepositoryRef) -> CodeIndex:
        return self._store.load(repository)

    def search(
        self,
        index: CodeIndex,
        query: str,
        task: AiTask,
        *,
        keywords: str | None = None,
        top_k: int | None = None,
    ) -> list[SearchHit]:
        """query는 의미 검색에, keywords는 낱말 검색에 쓴다. 기본은 같은 문장이다."""
        return index.search(
            self._embedder.embed_query(query, task),
            top_k or self._top_k,
            (keywords or query) if self._hybrid else None,
        )
