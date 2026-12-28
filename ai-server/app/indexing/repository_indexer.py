"""저장소를 내려받아 검색 인덱스를 만든다"""

import logging
import tempfile
from collections.abc import Callable
from pathlib import Path

import numpy as np

from app.clients.git_client import GitClient
from app.clients.github_client import GitHubClient
from app.core.repository import RepositoryRef
from app.indexing.source_loader import SourceLoader
from app.search.code_chunk import CodeChunk, split_supporting
from app.search.code_index import CodeIndex, content_key
from app.search.embedder import CodeEmbedder
from app.search.index_store import IndexStore
from app.usage.ai_task import AiTask, Feature

logger = logging.getLogger(__name__)

Progress = Callable[[int, str], None]


class RepositoryIndexer:
    def __init__(
        self,
        github: GitHubClient,
        git: GitClient,
        loader: SourceLoader,
        embedder: CodeEmbedder,
        store: IndexStore,
    ):
        self._github = github
        self._git = git
        self._loader = loader
        self._embedder = embedder
        self._store = store

    def index(
        self,
        repository: RepositoryRef,
        on_progress: Progress,
        max_source_mb: int | None = None,
    ) -> str:
        """인덱스를 최신 커밋에 맞추고 그 커밋 해시를 돌려준다."""
        on_progress(2, "저장소를 확인하는 중")
        self._github.ensure_indexable(repository)
        latest = self._git.latest_commit(repository)
        previous = None
        if indexed := self._store.commit_of(repository):
            if indexed == latest:
                logger.info("%s: 새 커밋이 없어 기존 인덱스를 씁니다.", repository.key)
                return latest
            previous = self._store.load(repository)

        on_progress(5, "저장소를 내려받는 중")
        # Windows에서 .git의 읽기 전용 파일 때문에 정리가 실패해도 결과는 유효하다.
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
            source = Path(directory) / "source"
            commit = self._git.clone(repository, source)
            on_progress(15, "코드를 나누는 중")
            chunks = self._loader.load_chunks(source, max_source_mb)
            documents = self._loader.load_documents(source)

        main, rest = split_supporting(chunks)

        on_progress(20, "코드 임베딩을 만드는 중")
        vectors = self._embed(repository, main, previous, on_progress)
        on_progress(97, "분석 결과를 저장하는 중")
        if previous:
            _keep_summary(previous.documents, documents)
        self._store.save(repository, commit, main + rest, vectors, documents)
        return commit

    def _embed(
        self,
        repository: RepositoryRef,
        chunks: list[CodeChunk],
        previous: CodeIndex | None,
        on_progress: Progress,
    ) -> np.ndarray:
        """바뀌지 않은 조각은 이전 임베딩을 다시 쓰고 나머지만 새로 만든다."""
        known = previous.vectors_by_content() if previous else {}
        keys = [content_key(chunk) for chunk in chunks]
        missing = {
            key: chunk
            for key, chunk in zip(keys, chunks, strict=True)
            if key not in known
        }
        logger.info(
            "%s: 조각 %d개 중 %d개를 새로 임베딩합니다.",
            repository.key,
            len(chunks),
            len(missing),
        )
        if missing:

            def report(done: int, total: int) -> None:
                on_progress(
                    20 + 75 * done // total, f"코드 임베딩을 만드는 중 ({done}/{total})"
                )

            vectors = self._embedder.embed_documents(
                list(missing.values()), AiTask(Feature.INDEXING, repository), report
            )
            known.update(zip(missing, vectors, strict=True))
        return np.stack([known[key] for key in keys])


def _keep_summary(previous: dict[str, dict], documents: dict[str, dict]) -> None:
    """README가 그대로면 이전 요약을 다시 쓴다."""
    old, new = previous.get("README"), documents.get("README")
    if old and new and "summary" in old and old["content"] == new["content"]:
        new["summary"] = old["summary"]
