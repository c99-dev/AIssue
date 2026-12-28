"""커밋마다 코드를 한 번만 내려받아 다시 쓴다"""

import gzip
import json
import logging
import tempfile
import threading
import time
import uuid
from collections import OrderedDict
from pathlib import Path

from app.clients.git_client import GitClient
from app.core.config import Config
from app.core.repository import RepositoryRef
from app.source.code_chunk import CodeChunk, chunk_content
from app.source.code_snapshot import CodeSnapshot
from app.source.code_splitter import CodeSplitter
from app.source.source_loader import SourceLoader

logger = logging.getLogger(__name__)

# 코드를 나누는 방식을 바꾸면 올린다. 예전에 나눠 둔 파일은 쓰지 않는다.
SNAPSHOT_FORMAT = 3


class SnapshotStore:
    """스냅샷을 메모리와 파일에 저장한다. 둘 다 오래 쓰지 않은 것부터 지운다."""

    def __init__(self, config: Config, git: GitClient, loader: SourceLoader):
        self._folder = (
            config.data_dir / "snapshots" / f"{SNAPSHOT_FORMAT}-{config.chunk_size}"
        )
        self._folder.mkdir(parents=True, exist_ok=True)
        self._git = git
        self._loader = loader
        self._chunk_size = config.chunk_size
        self._splitter = CodeSplitter(config.chunk_size)
        self._memory_limit = config.snapshot_memory_limit
        self._file_limit = config.snapshot_file_limit
        self._loaded: OrderedDict[tuple[str, str], CodeSnapshot] = OrderedDict()
        self._lock = threading.Lock()
        # 큰 저장소를 여럿 함께 나누면 메모리와 CPU가 모자란다. 같은 커밋을 동시에
        # 요청했을 때 한 번만 내려받는 역할도 한다.
        self._preparing = threading.Lock()

    def latest_commit(self, repository: RepositoryRef) -> str:
        return self._git.latest_commit(repository)

    def has(self, repository: RepositoryRef, commit: str) -> bool:
        """내려받지 않고 바로 열 수 있는지 확인한다."""
        with self._lock:
            if (repository.key, commit) in self._loaded:
                return True
        return self._path(repository, commit).exists()

    def open(self, repository: RepositoryRef, commit: str) -> CodeSnapshot:
        if snapshot := self._recall(repository, commit):
            return snapshot
        with self._preparing:
            # 기다리는 동안 다른 요청이 준비해 두었을 수 있다.
            if snapshot := self._recall(repository, commit):
                return snapshot
            snapshot = self._read(repository, commit)
            if snapshot is None:
                snapshot = self._prepare(repository, commit)
                self._write(snapshot)
            self._remember(snapshot)
            return snapshot

    def _recall(self, repository: RepositoryRef, commit: str) -> CodeSnapshot | None:
        key = (repository.key, commit)
        with self._lock:
            if key in self._loaded:
                self._loaded.move_to_end(key)
            return self._loaded.get(key)

    def _remember(self, snapshot: CodeSnapshot) -> None:
        with self._lock:
            self._loaded[snapshot.repository.key, snapshot.commit] = snapshot
            while len(self._loaded) > self._memory_limit:
                self._loaded.popitem(last=False)

    def _prepare(self, repository: RepositoryRef, commit: str) -> CodeSnapshot:
        started = time.monotonic()
        # Windows에서 .git의 읽기 전용 파일 때문에 정리가 실패해도 결과는 유효하다.
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
            source = Path(directory) / "source"
            self._git.checkout(repository, commit, source)
            code = self._loader.load_code(source)
            documents = self._loader.load_documents(source)
        chunks = [
            chunk
            for path, text in code.items()
            for chunk in self._splitter.split(path, text)
        ]
        snapshot = CodeSnapshot(repository, commit, code, documents, chunks)
        logger.info(
            "%s: 코드 조각 %d개를 준비했습니다. (%.1f초)",
            repository.key,
            len(snapshot.chunks),
            time.monotonic() - started,
        )
        return snapshot

    def _path(self, repository: RepositoryRef, commit: str) -> Path:
        name = f"{repository.key.replace('/', '__')}__{commit}.json.gz"
        return self._folder / name

    def _read(self, repository: RepositoryRef, commit: str) -> CodeSnapshot | None:
        path = self._path(repository, commit)
        try:
            data = json.loads(gzip.decompress(path.read_bytes()))
        except (OSError, EOFError, ValueError):
            return None
        path.touch()
        lines = {
            name: text.removesuffix("\n").split("\n")
            for name, text in data["code"].items()
        }
        chunks = [
            CodeChunk(
                name,
                start,
                end,
                chunk_content(lines[name], start, end, self._chunk_size),
                scope,
            )
            for name, start, end, scope in data["chunks"]
        ]
        return CodeSnapshot(repository, commit, data["code"], data["documents"], chunks)

    def _write(self, snapshot: CodeSnapshot) -> None:
        """임시 파일에 다 쓴 다음 이름을 바꾼다. 도중에 멈춰도 깨진 파일이 남지 않는다."""
        data = {
            "code": snapshot.code,
            "documents": snapshot.documents,
            "chunks": [
                (chunk.path, chunk.start_line, chunk.end_line, chunk.scope)
                for chunk in snapshot.chunks
            ],
        }
        target = self._path(snapshot.repository, snapshot.commit)
        staging = target.with_name(f"{uuid.uuid4().hex}.new")
        content = json.dumps(data, ensure_ascii=False).encode("utf-8")
        staging.write_bytes(gzip.compress(content, compresslevel=6))
        staging.replace(target)

        files = sorted(
            self._folder.glob("*.json.gz"), key=lambda path: path.stat().st_mtime
        )
        for path in files[: -self._file_limit]:
            path.unlink(missing_ok=True)
