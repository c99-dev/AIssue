"""Express에 작업 결과를 알린다"""

import logging
import time

import requests

from app.core.config import Config
from app.core.security import TOKEN_HEADER
from app.indexing.job_store import IndexingJob

logger = logging.getLogger(__name__)


class BackendClient:
    def __init__(self, config: Config):
        self._url = config.callback_url
        self._headers = {TOKEN_HEADER: config.internal_api_token}

    def notify_finished(self, job: IndexingJob, attempts: int = 3) -> None:
        """분석이 끝났다고 알린다. 끝내 실패해도 Express가 상태 조회로 결과를 확인한다."""
        payload = {
            "repository": job.repository.full_name,
            "status": job.status,
            "user_ids": job.user_ids,
            "commit_sha": job.commit_sha,
            "error_code": job.error_code,
            "error_message": job.error_message,
        }
        for attempt in range(attempts):
            try:
                response = requests.post(
                    self._url,
                    json=payload,
                    headers=self._headers,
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
