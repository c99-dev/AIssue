"""코드 인덱스를 파일로 저장하고 읽는다"""

import json
import shutil
import threading
import uuid
from collections import OrderedDict
from dataclasses import asdict
from pathlib import Path

import faiss
import numpy as np

from app.core.config import Config
from app.core.exceptions import IndexNotFoundError
from app.core.repository import RepositoryRef
from app.search.code_chunk import CodeChunk
from app.search.code_index import CodeIndex

# 분할 방식이나 임베딩 입력 형식을 바꾸면 올린다. 예전 인덱스는 다시 만든다.
INDEX_FORMAT = 1


class IndexStore:
    """인덱스를 파일로 저장한다.

    manifest에 임베딩 모델과 차원, 분할 설정을 함께 적어 두고 현재 설정과 다르면
    없는 것으로 본다. 서로 다른 모델의 벡터가 섞이는 일을 막는다.
    """

    def __init__(self, config: Config):
        self._root = config.data_dir / "indexes"
        self._limit = config.loaded_index_limit
        self._spec = {
            "format": INDEX_FORMAT,
            "embedding_model": config.embedding_model,
            "embedding_dimension": config.embedding_dimension,
            "chunk_size": config.chunk_size,
            "chunk_overlap": config.chunk_overlap,
        }
        self._loaded: OrderedDict[str, CodeIndex] = OrderedDict()
        self._lock = threading.RLock()

    def commit_of(self, repository: RepositoryRef) -> str | None:
        """현재 설정으로 만든 인덱스가 있으면 그 커밋을 돌려준다."""
        path = repository.path_in(self._root) / "manifest.json"
        try:
            manifest = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        return manifest.get("commit") if manifest.get("spec") == self._spec else None

    def load(self, repository: RepositoryRef) -> CodeIndex:
        with self._lock:
            commit = self.commit_of(repository)
            if commit is None:
                self._loaded.pop(repository.key, None)
                raise IndexNotFoundError(
                    "저장소 분석 결과가 없습니다. 저장소를 먼저 분석해 주세요."
                )
            cached = self._loaded.get(repository.key)
            if cached is None or cached.commit != commit:
                cached = self._read(repository.path_in(self._root), commit)
                self._loaded[repository.key] = cached
            self._loaded.move_to_end(repository.key)
            while len(self._loaded) > self._limit:
                self._loaded.popitem(last=False)
            return cached

    def save(
        self,
        repository: RepositoryRef,
        commit: str,
        chunks: list[CodeChunk],
        vectors: np.ndarray,
        documents: dict[str, dict[str, str]],
    ) -> None:
        """임시 폴더에 모두 쓴 다음 한 번에 바꾼다. 도중에 멈춰도 이전 인덱스가 남는다."""
        index = faiss.IndexFlatIP(vectors.shape[1])
        index.add(vectors)

        target = repository.path_in(self._root)
        target.parent.mkdir(parents=True, exist_ok=True)
        suffix = uuid.uuid4().hex
        staging = target.with_name(f".{target.name}.{suffix}.new")
        previous = target.with_name(f".{target.name}.{suffix}.old")
        staging.mkdir()
        try:
            # faiss.write_index는 Windows에서 한글이 든 경로를 열지 못한다.
            (staging / "index.faiss").write_bytes(faiss.serialize_index(index))
            _write_json(staging / "chunks.json", [asdict(chunk) for chunk in chunks])
            _write_json(staging / "documents.json", documents)
            _write_json(
                staging / "manifest.json", {"spec": self._spec, "commit": commit}
            )
            with self._lock:
                if target.exists():
                    target.rename(previous)
                staging.rename(target)
                self._loaded.pop(repository.key, None)
        finally:
            shutil.rmtree(staging, ignore_errors=True)
            shutil.rmtree(previous, ignore_errors=True)

    def save_documents(self, repository: RepositoryRef, index: CodeIndex) -> None:
        """문서에 더한 요약을 저장한다. 그사이 인덱스가 바뀌었으면 저장하지 않는다."""
        path = repository.path_in(self._root)
        with self._lock:
            if self.commit_of(repository) != index.commit:
                return
            staging = path / "documents.json.new"
            _write_json(staging, index.documents)
            staging.replace(path / "documents.json")

    @staticmethod
    def _read(path: Path, commit: str) -> CodeIndex:
        chunks = json.loads((path / "chunks.json").read_text(encoding="utf-8"))
        documents = json.loads((path / "documents.json").read_text(encoding="utf-8"))
        return CodeIndex(
            [CodeChunk(**chunk) for chunk in chunks],
            faiss.deserialize_index(np.fromfile(path / "index.faiss", dtype=np.uint8)),
            documents,
            commit,
        )


def _write_json(path: Path, value) -> None:
    path.write_text(json.dumps(value, ensure_ascii=False), encoding="utf-8")
