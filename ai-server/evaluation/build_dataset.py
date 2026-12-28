"""해결된 이슈와 그 이슈를 고친 PR의 수정 파일을 짝지어 검색 평가 세트를 만든다.

실행: python -m evaluation.build_dataset small  (로그인한 GitHub CLI가 필요하다)

사람이 고르지 않도록 규칙으로만 뽑는다.
- 최근에 병합된 PR 중 같은 저장소의 이슈 하나를 닫은 것
- 테스트를 뺀 소스 파일을 1~3개 고쳤고, 새로 만든 소스 파일은 없는 것
- 이슈를 PR보다 먼저 만들었고 본문이 50자 이상인 것
"""

import json
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

from app.source.source_loader import EXCLUDED_DIRECTORIES
from app.source.syntax import GRAMMARS

# 세트마다 저장소와 저장소에서 뽑을 문항 수
DATASETS = {
    "small": (
        (
            "pallets/click",
            "encode/httpx",
            "psf/requests",
            "axios/axios",
            "expressjs/express",
            "gin-gonic/gin",
        ),
        20,
    ),
    "large": (
        ("pandas-dev/pandas", "scikit-learn/scikit-learn", "prettier/prettier"),
        8,
    ),
}
MAX_FIXED_FILES = 3
MIN_BODY_CHARS = 50

_TEST_PATH = re.compile(
    r"(^|/)(tests?|__tests__|spec|examples?|docs?|benchmarks?|sandbox)/|"
    r"(^|/)test_|_test\.|\.(test|spec)\.|(^|/)conftest\.py$"
)
_QUERY = """
query($search: String!, $cursor: String) {
  search(query: $search, type: ISSUE, first: 50, after: $cursor) {
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest {
      number createdAt baseRefOid
      files(first: 50) { totalCount nodes { path changeType } }
      closingIssuesReferences(first: 2) {
        totalCount
        nodes { number createdAt body repository { nameWithOwner } }
      }
    } }
  }
}
"""


def main() -> None:
    name = sys.argv[1]
    repositories, limit = DATASETS[name]
    cases = [case for repository in repositories for case in collect(repository, limit)]
    dataset_path(name).write_text(
        json.dumps(cases, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    print(f"{len(cases)}건을 저장했습니다.")


def dataset_path(name: str) -> Path:
    return Path(__file__).with_name(f"dataset_{name}.json")


def collect(repository: str, limit: int) -> list[dict]:
    cases: dict[int, dict] = {}
    cursor = None
    while len(cases) < limit:
        page = _search(repository, cursor)
        for pull in page["nodes"]:
            case = to_case(repository, pull)
            if case:
                cases.setdefault(case["issue"], case)
        if not page["pageInfo"]["hasNextPage"]:
            break
        cursor = page["pageInfo"]["endCursor"]
    selected = list(cases.values())[:limit]
    print(f"{repository}: {len(selected)}건")
    return selected


def to_case(repository: str, pull: dict) -> dict | None:
    """조건에 맞는 PR만 평가 문항으로 바꾼다."""
    issues, files = pull["closingIssuesReferences"], pull["files"]
    if issues["totalCount"] != 1 or files["totalCount"] > len(files["nodes"]):
        return None
    issue = issues["nodes"][0]
    if (
        issue["repository"]["nameWithOwner"] != repository
        or issue["createdAt"] >= pull["createdAt"]
        or len(issue["body"].strip()) < MIN_BODY_CHARS
    ):
        return None

    sources = [file for file in files["nodes"] if is_source(file["path"])]
    if not 1 <= len(sources) <= MAX_FIXED_FILES or any(
        file["changeType"] != "MODIFIED" for file in sources
    ):
        return None
    return {
        "repository": repository,
        "issue": issue["number"],
        "pull_request": pull["number"],
        "commit": pull["baseRefOid"],
        "files": sorted(file["path"] for file in sources),
    }


def is_source(path: str) -> bool:
    parsed = PurePosixPath(path)
    return (
        parsed.suffix.lower() in GRAMMARS
        and not _TEST_PATH.search(path.lower())
        and not EXCLUDED_DIRECTORIES.intersection(parsed.parts[:-1])
    )


def _search(repository: str, cursor: str | None) -> dict:
    command = ["gh", "api", "graphql", "-f", f"query={_QUERY}"]
    search = f"repo:{repository} is:pr is:merged linked:issue sort:created-desc"
    command += ["-f", f"search={search}"]
    if cursor:
        command += ["-f", f"cursor={cursor}"]
    output = subprocess.run(command, check=True, capture_output=True).stdout
    return json.loads(output)["data"]["search"]


if __name__ == "__main__":
    main()
