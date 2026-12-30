"""평가에 쓸 저장소와 이슈를 내려받는다"""

import io
import json
import subprocess
import tarfile
import tempfile
from collections import defaultdict
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

from app.core.config import Config
from app.core.repository import RepositoryRef
from app.generation.issue import Issue
from app.source.code_chunk import CodeChunk
from app.source.code_snapshot import CodeSnapshot
from app.source.code_splitter import CodeSplitter
from app.source.source_loader import SourceLoader
from evaluation.build_dataset import dataset_path

# 호출마다 비용이 드는 평가에 쓰는 저장소마다의 문항 수
CASES_PER_REPOSITORY = 4


@dataclass(frozen=True)
class Case:
    repository: str
    issue_number: int
    pull_request: int
    commit: str
    files: frozenset[str]
    issue: Issue | None

    @property
    def id(self) -> str:
        return _case_id(self.repository, self.issue_number)


def load_cases(cache: Path, dataset: str, *, with_issues: bool = True) -> list[Case]:
    """평가할 커밋과 이슈 본문을 받는다. 한 번 받은 것은 다시 쓴다."""
    items = json.loads(dataset_path(dataset).read_text(encoding="utf-8"))
    commits = defaultdict(set)
    for item in items:
        commits[item["repository"]].add(item["commit"])
    with ThreadPoolExecutor(max_workers=6) as executor:
        list(executor.map(lambda args: _fetch(cache, *args), commits.items()))

    ids = [(item["repository"], item["issue"]) for item in items]
    issues = _load_issues(cache, ids) if with_issues else {}
    return [
        Case(
            repository=item["repository"],
            issue_number=item["issue"],
            pull_request=item["pull_request"],
            commit=item["commit"],
            files=frozenset(item["files"]),
            issue=issues.get(key),
        )
        for item, key in zip(items, ids, strict=True)
    ]


def _load_issues(
    cache: Path, ids: list[tuple[str, int]]
) -> dict[tuple[str, int], Issue]:
    path = cache / "issues.json"
    issues = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    missing = [key for key in ids if _case_id(*key) not in issues]
    with ThreadPoolExecutor(max_workers=6) as executor:
        fetched = executor.map(lambda key: _fetch_issue(*key), missing)
        for key, issue in zip(missing, fetched, strict=True):
            issues[_case_id(*key)] = issue
    path.write_text(json.dumps(issues, ensure_ascii=False), encoding="utf-8")
    return {key: Issue(**issues[_case_id(*key)]) for key in ids}


def select(cases: list[Case]) -> list[Case]:
    """저장소마다 최근 PR부터 같은 수를 고른다."""
    by_repository = defaultdict(list)
    for case in cases:
        by_repository[case.repository].append(case)
    return [
        case
        for items in by_repository.values()
        for case in items[:CASES_PER_REPOSITORY]
    ]


@contextmanager
def checkout(cache: Path, case: Case) -> Iterator[Path]:
    """PR이 고치기 전 커밋의 파일을 임시 폴더에 푼다."""
    archive = subprocess.run(
        ["git", "-C", _mirror(cache, case.repository), "archive", case.commit],
        check=True,
        capture_output=True,
    ).stdout
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            files = [member for member in tar.getmembers() if not member.issym()]
            tar.extractall(directory, members=files, filter="data")
        yield Path(directory)


class SnapshotBuilder:
    """문항의 코드를 서비스와 같은 방법으로 나눈다. 커밋이 달라도 같은 파일은 한 번만 나눈다."""

    def __init__(self, config: Config, cache: Path):
        self._cache = cache
        self._loader = SourceLoader(config)
        self._splitter = CodeSplitter(config.chunk_size)
        self._chunks: dict[tuple[str, str], list[CodeChunk]] = {}

    def build(self, case: Case) -> CodeSnapshot:
        with checkout(self._cache, case) as root:
            code = self._loader.load_code(root)
            documents = self._loader.load_documents(root)
        for file in code.items():
            if file not in self._chunks:
                self._chunks[file] = self._splitter.split(*file)
        chunks = [chunk for file in code.items() for chunk in self._chunks[file]]
        repository = RepositoryRef(*case.repository.split("/"))
        return CodeSnapshot(repository, case.commit, code, documents, chunks)


def load_changes(cache: Path, cases: list[Case]) -> dict[str, dict[str, str]]:
    """문항마다 PR이 고친 파일의 diff를 받는다."""
    path = cache / "changes.json"
    changes = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    missing = [case for case in cases if case.id not in changes]
    with ThreadPoolExecutor(max_workers=6) as executor:
        for case, patches in zip(
            missing, executor.map(_fetch_patches, missing), strict=True
        ):
            changes[case.id] = patches
    path.write_text(json.dumps(changes, ensure_ascii=False), encoding="utf-8")
    return changes


def _fetch(cache: Path, repository: str, commits: set[str]) -> None:
    """평가할 커밋의 파일만 이력 없이 받는다."""
    git = ["git", "-C", _mirror(cache, repository)]
    if not git[-1].exists():
        subprocess.run(["git", "init", "-q", "--bare", git[-1]], check=True)
    missing = [
        commit
        for commit in commits
        if subprocess.run(
            [*git, "cat-file", "-e", commit], capture_output=True
        ).returncode
    ]
    if missing:
        url = f"https://github.com/{repository}.git"
        subprocess.run([*git, "fetch", "-q", "--depth=1", url, *missing], check=True)


def _mirror(cache: Path, repository: str) -> Path:
    return cache / f"{repository.replace('/', '__')}.git"


def _fetch_patches(case: Case) -> dict[str, str]:
    files = _github(f"repos/{case.repository}/pulls/{case.pull_request}/files")
    return {
        file["filename"]: file["patch"]
        for file in files
        if file["filename"] in case.files
    }


def _fetch_issue(repository: str, number: int) -> dict:
    issue = _github(f"repos/{repository}/issues/{number}")
    return {"title": issue["title"], "body": issue["body"] or ""}


def _github(path: str):
    command = ["gh", "api", f"{path}?per_page=100"]
    return json.loads(subprocess.run(command, check=True, capture_output=True).stdout)


def _case_id(repository: str, issue: int) -> str:
    return f"{repository}#{issue}"
