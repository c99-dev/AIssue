"""git으로 저장소를 내려받는다"""

import logging
import os
import subprocess
from pathlib import Path

from app.core.config import Config
from app.core.exceptions import CloneError
from app.core.repository import RepositoryRef

logger = logging.getLogger(__name__)


class GitClient:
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
