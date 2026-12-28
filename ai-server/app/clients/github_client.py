"""GitHub API 호출"""

import requests

from app.core.config import Config
from app.core.exceptions import (
    GitHubError,
    RepositoryNotFoundError,
    RepositoryTooLargeError,
)
from app.core.repository import RepositoryRef


class GitHubClient:
    def __init__(self, config: Config):
        self._max_clone_mb = config.max_clone_mb
        self._session = requests.Session()
        self._session.headers.update(
            {
                "Accept": "application/vnd.github+json",
                "User-Agent": "AIssue-Repository-Analyzer",
            }
        )
        if config.github_token:
            self._session.headers["Authorization"] = f"Bearer {config.github_token}"

    def ensure_indexable(self, repository: RepositoryRef) -> None:
        """공개 저장소인지, 내려받을 수 있는 크기인지 확인한다."""
        try:
            response = self._session.get(
                f"https://api.github.com/repos/{repository.full_name}", timeout=10
            )
        except requests.RequestException as error:
            raise GitHubError("GitHub에 연결하지 못했습니다.") from error

        if response.status_code in (404, 451):
            raise RepositoryNotFoundError("GitHub에서 저장소를 찾을 수 없습니다.")
        if response.status_code in (403, 429):
            raise GitHubError("GitHub API 사용 한도에 도달했습니다.")
        if not response.ok:
            raise GitHubError(f"GitHub 조회에 실패했습니다. ({response.status_code})")

        info = response.json()
        if info.get("private"):
            raise RepositoryNotFoundError("공개 저장소만 분석할 수 있습니다.")
        size_mb = info.get("size", 0) / 1024
        if size_mb > self._max_clone_mb:
            raise RepositoryTooLargeError(
                f"저장소 크기가 {self._max_clone_mb}MB를 넘습니다. "
                f"(현재 {size_mb:.0f}MB)"
            )
