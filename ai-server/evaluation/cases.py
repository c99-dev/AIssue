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

from app.generation.issue_analyzer import MAX_ISSUE_CHARS

DATASET = Path(__file__).with_name("dataset.json")


@dataclass(frozen=True)
class Case:
    repository: str
    issue: int
    pull_request: int
    commit: str
    files: frozenset[str]
    title: str
    body: str

    @property
    def id(self) -> str:
        return _case_id(self.repository, self.issue)


def load_cases(cache: Path, repository: str | None = None) -> list[Case]:
    """저장소를 복제하고 이슈 본문을 받는다. 한 번 받은 것은 다시 쓴다."""
    items = [
        item
        for item in json.loads(DATASET.read_text(encoding="utf-8"))
        if repository in (None, item["repository"])
    ]
    path = cache / "issues.json"
    issues = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    with ThreadPoolExecutor(max_workers=6) as executor:
        commits = defaultdict(set)
        for item in items:
            commits[item["repository"]].add(item["commit"])
        list(executor.map(lambda args: _clone(cache, *args), commits.items()))

        ids = [(item["repository"], item["issue"]) for item in items]
        missing = [key for key in ids if _case_id(*key) not in issues]
        fetched = executor.map(lambda key: _fetch_issue(*key), missing)
        for key, issue in zip(missing, fetched, strict=True):
            issues[_case_id(*key)] = issue
    path.write_text(json.dumps(issues, ensure_ascii=False), encoding="utf-8")

    cases = []
    for item in items:
        issue = issues[_case_id(item["repository"], item["issue"])]
        cases.append(
            Case(
                repository=item["repository"],
                issue=item["issue"],
                pull_request=item["pull_request"],
                commit=item["commit"],
                files=frozenset(item["files"]),
                title=issue["title"],
                body=issue["body"][:MAX_ISSUE_CHARS],
            )
        )
    return cases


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


def _clone(cache: Path, repository: str, commits: set[str]) -> None:
    target = _mirror(cache, repository)
    url = f"https://github.com/{repository}.git"
    if not target.exists():
        subprocess.run(["git", "clone", "-q", "--bare", url, target], check=True)
    # 브랜치가 지워지거나 다시 쓰인 커밋은 해시로 따로 받는다.
    for commit in commits:
        check = ["git", "-C", target, "cat-file", "-e", commit]
        if subprocess.run(check, capture_output=True).returncode:
            subprocess.run(
                ["git", "-C", target, "fetch", "-q", url, commit], check=True
            )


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
