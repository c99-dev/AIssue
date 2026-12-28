"""GitHub 저장소 확인과 복제"""

import logging
import os
import subprocess
from pathlib import Path

import requests

from app.core.config import Config
from app.core.exceptions import (
    CloneError,
    GitHubError,
    RepositoryNotFoundError,
    RepositoryTooLargeError,
)
from app.core.repository import RepositoryRef

logger = logging.getLogger(__name__)


class GitHubService:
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


class GitService:
    """신뢰할 수 없는 저장소를 내려받는다.

    심볼릭 링크, 훅, 하위 모듈, 자격 증명 입력을 모두 끄고 HTTPS만 허용한다.
    """

    _SAFE_OPTIONS = (
        "-c", "core.symlinks=false",
        "-c", f"core.hooksPath={os.devnull}",
        "-c", "credential.helper=",
        "-c", "protocol.allow=never",
        "-c", "protocol.https.allow=always",
    )  # fmt: skip

    def __init__(self, config: Config):
        self._timeout = config.clone_timeout_seconds

    def latest_commit(self, repository: RepositoryRef) -> str:
        output = self._run("ls-remote", "--", repository.url, "HEAD")
        if not output:
            raise CloneError("저장소에 커밋이 없습니다.")
        return output.split()[0]

    def clone(self, repository: RepositoryRef, destination: Path) -> str:
        """최신 커밋만 복제하고 커밋 해시를 돌려준다."""
        self._run(
            "clone",
            "--quiet",
            "--depth=1",
            "--single-branch",
            "--no-tags",
            "--no-recurse-submodules",
            "--",
            repository.url,
            str(destination),
        )
        return self._run("-C", str(destination), "rev-parse", "HEAD")

    def _run(self, *arguments: str) -> str:
        environment = {
            **os.environ,
            "GIT_TERMINAL_PROMPT": "0",
            "GIT_CONFIG_GLOBAL": os.devnull,
            "GIT_LFS_SKIP_SMUDGE": "1",
        }
        try:
            result = subprocess.run(
                ["git", *self._SAFE_OPTIONS, *arguments],
                env=environment,
                stdin=subprocess.DEVNULL,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=self._timeout,
            )
        except subprocess.TimeoutExpired as error:
            raise CloneError("저장소를 내려받는 시간이 초과됐습니다.") from error
        if result.returncode != 0:
            logger.warning("git 실패(%d): %s", result.returncode, result.stderr[-500:])
            raise CloneError("저장소를 내려받지 못했습니다.")
        return result.stdout.strip()
