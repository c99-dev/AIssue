"""저장소 인덱싱 작업 실행"""

import logging
import time
from concurrent.futures import ThreadPoolExecutor

from app.clients.backend_client import BackendClient
from app.core.config import Config
from app.core.exceptions import AppError
from app.core.repository import RepositoryRef
from app.indexing.job_store import IndexingJob, JobStore
from app.indexing.repository_indexer import RepositoryIndexer

logger = logging.getLogger(__name__)


class IndexingService:
    """작업을 순서대로 실행하고 결과를 Express에 알린다."""

    def __init__(
        self,
        config: Config,
        jobs: JobStore,
        indexer: RepositoryIndexer,
        backend: BackendClient,
    ):
        self._config = config
        self._jobs = jobs
        self._indexer = indexer
        self._backend = backend
        self._executor = ThreadPoolExecutor(
            max_workers=config.indexing_workers, thread_name_prefix="indexing"
        )

    def request(
        self,
        repository: RepositoryRef,
        user_id: int | None = None,
        max_source_mb: int | None = None,
    ) -> IndexingJob:
        job, created = self._jobs.request(repository, user_id, max_source_mb)
        if created:
            self._executor.submit(self.run, repository)
        return job

    def resume(self) -> None:
        """서버가 꺼지면서 멈춘 작업을 다시 시작한다."""
        for job in self._jobs.active():
            if job.attempts >= self._config.max_job_attempts:
                failed = self._jobs.fail(
                    job.repository,
                    "INDEXING_INTERRUPTED",
                    "분석이 여러 번 중단됐습니다. 다시 요청해 주세요.",
                )
                self._executor.submit(self._backend.notify_finished, failed)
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
        self._backend.notify_finished(job)

    def shutdown(self) -> None:
        self._executor.shutdown(wait=False, cancel_futures=True)
