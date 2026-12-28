"""저장소 인덱싱 작업 실행"""

import logging
import tempfile
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import requests

from app.core.config import Config
from app.core.exceptions import AppError
from app.core.repository import RepositoryRef
from app.core.security import TOKEN_HEADER
from app.services.document_loader import CodeChunk, DocumentLoader, split_supporting
from app.services.embeddings import CodeEmbedder
from app.services.faiss_service import CodeIndex, IndexStore, content_key
from app.services.github_service import GitHubService, GitService
from app.services.status_service import IndexingJob, JobStore

logger = logging.getLogger(__name__)

Progress = Callable[[int, str], None]


class RepositoryIndexer:
    """저장소를 내려받아 검색 인덱스를 만든다."""

    def __init__(
        self,
        github: GitHubService,
        git: GitService,
        loader: DocumentLoader,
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
            key: (chunk.path, chunk.content)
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

            vectors = self._embedder.embed_documents(list(missing.values()), report)
            known.update(zip(missing, vectors, strict=True))
        return np.stack([known[key] for key in keys])


def _keep_summary(previous: dict[str, dict], documents: dict[str, dict]) -> None:
    """README가 그대로면 이전 요약을 다시 쓴다."""
    old, new = previous.get("README"), documents.get("README")
    if old and new and "summary" in old and old["content"] == new["content"]:
        new["summary"] = old["summary"]


class IndexingService:
    """작업을 순서대로 실행하고 결과를 Express에 알린다."""

    def __init__(self, config: Config, jobs: JobStore, indexer: RepositoryIndexer):
        self._config = config
        self._jobs = jobs
        self._indexer = indexer
        self._executor = ThreadPoolExecutor(
            max_workers=config.indexing_workers, thread_name_prefix="indexing"
        )

    def request(
        self,
        repository: RepositoryRef,
        user_id: int | None = None,
        max_source_mb: int | None = None,
    ) -> tuple[IndexingJob, bool]:
        job, created = self._jobs.request(repository, user_id, max_source_mb)
        if created:
            self._executor.submit(self.run, repository)
        return job, created

    def resume(self) -> None:
        """서버가 꺼지면서 멈춘 작업을 다시 시작한다."""
        for job in self._jobs.active():
            if job.attempts >= self._config.max_indexing_attempts:
                failed = self._jobs.fail(
                    job.repository,
                    "INDEXING_INTERRUPTED",
                    "분석이 여러 번 중단됐습니다. 다시 요청해 주세요.",
                )
                self._executor.submit(self._notify, failed)
            else:
                logger.info("%s: 중단된 분석을 다시 시작합니다.", job.repository.key)
                self._executor.submit(self.run, job.repository)

    def run(self, repository: RepositoryRef) -> None:
        self._jobs.start(repository)
        started = time.monotonic()
        try:
            commit = self._indexer.index(
                repository,
                lambda progress, step: self._jobs.advance(repository, progress, step),
                self._jobs.get(repository).max_source_mb,
            )
            job = self._jobs.complete(repository, commit)
            logger.info(
                "%s: 분석 완료 (%.1f초)", repository.key, time.monotonic() - started
            )
        except AppError as error:
            logger.warning("%s: 분석 실패 (%s)", repository.key, error.error_code)
            job = self._jobs.fail(repository, error.error_code, error.message)
        except Exception:
            logger.exception("%s: 분석 중 예상하지 못한 오류", repository.key)
            job = self._jobs.fail(
                repository, "INDEXING_FAILED", "분석 중 오류가 발생했습니다."
            )
        self._notify(job)

    def shutdown(self) -> None:
        self._executor.shutdown(wait=False, cancel_futures=True)

    def _notify(self, job: IndexingJob, attempts: int = 3) -> None:
        """완료 콜백을 보낸다. 끝내 실패해도 Express가 상태 조회로 결과를 확인한다."""
        payload = {
            "repo_name": job.repository.full_name,
            "status": job.status,
            "user_ids": job.user_ids,
            "commit_sha": job.commit_sha,
            "error_code": job.error_code,
            "error_message": job.error_message,
        }
        for attempt in range(attempts):
            try:
                response = requests.post(
                    self._config.callback_url,
                    json=payload,
                    headers={TOKEN_HEADER: self._config.internal_api_token},
                    timeout=30,
                    allow_redirects=False,
                )
                if response.ok:
                    return
                reason = f"HTTP {response.status_code}"
            except requests.RequestException as error:
                reason = type(error).__name__
            logger.warning("%s: 콜백 실패 (%s)", job.repository.key, reason)
            if attempt < attempts - 1:
                time.sleep(2**attempt)
