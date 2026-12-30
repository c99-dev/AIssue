"""AI의 수정안이 PR에 든 테스트를 통과하는지 확인한다.

실행: python -m evaluation.run_pr_tests

받은 저장소의 코드와 AI가 쓴 코드를 실행하므로 비밀값이 없는 곳에서만 돌린다.
(.github/workflows/evaluate.yml)

문항마다 PR이 바꾼 테스트만 넣고 수정을 바꿔 가며 실행한다. 고치지 않으면 실패하고 PR의 수정으로는
통과하는 문항만 채점한다. 나머지는 테스트가 없거나 이 환경에서 확인할 수 없는 문항이다.
점검하기 전의 초안(draft)과 점검한 수정안(reviewed)을 나눠 채점한다.
"""

import json
import os
import re
import subprocess
from collections import defaultdict
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from app.core.config import Config
from evaluation.cases import Case, checkout, load_cases, select

RESULTS = Path(__file__).with_name("pr_test_results.json")
ANALYSES = Path(__file__).with_name("analysis_results.json")
REVIEWS = Path(__file__).with_name("review_results.json")
TIMEOUT_SECONDS = 600


@dataclass(frozen=True)
class Runner:
    """저장소의 테스트를 실행하는 방법. {tests}에는 PR이 바꾼 테스트 파일이 들어간다."""

    test_path: str
    install: tuple[str, ...]
    test: str


def _pytest(*packages: str) -> Runner:
    return Runner(
        r"(.+/)?test_\w+\.py",
        ("python -m venv .venv", f".venv/bin/pip install {' '.join(packages)}"),
        ".venv/bin/python -m pytest {tests}",
    )


RUNNERS = {
    "pallets/click": _pytest("-e", ".", "pytest"),
    "encode/httpx": _pytest("-r", "requirements.txt"),
    "psf/requests": _pytest("-e", ".[socks]", "-r", "requirements-dev.txt"),
    "axios/axios": Runner(
        r"tests/unit/.+\.test\.js",
        ("npm ci --ignore-scripts",),
        "npx vitest run --project unit {tests}",
    ),
    "expressjs/express": Runner(
        r"test/[^/]+\.js",
        ("npm install --ignore-scripts",),
        "npx mocha --require test/support/env --check-leaks {tests}",
    ),
    "gin-gonic/gin": Runner(
        r".+_test\.go", ("go mod download",), "go test {test_folders}"
    ),
}


class Workspace:
    """문항 하나의 코드를 푼 폴더. 실행한 내용은 log에 남긴다."""

    def __init__(self, root: Path, log: Path):
        self._root = root
        self._log = log

    def run(self, command: str) -> bool:
        with self._log.open("a", encoding="utf-8") as log:
            log.write(f"\n$ {command}\n")
            log.flush()
            try:
                result = subprocess.run(
                    command.split(),
                    cwd=self._root,
                    stdout=log,
                    stderr=subprocess.STDOUT,
                    timeout=TIMEOUT_SECONDS,
                    # GitHub 토큰 같은 환경 변수를 넘기지 않는다.
                    env={name: os.environ[name] for name in ("PATH", "HOME")},
                )
            except subprocess.TimeoutExpired:
                log.write("시간 초과\n")
                return False
        return result.returncode == 0

    def apply(self, patch: str, *, reverse: bool = False) -> None:
        subprocess.run(
            ["git", "apply", *(["--reverse"] if reverse else []), "-"],
            cwd=self._root,
            input=patch.encode(),
            check=True,
        )


def split_patch(patch: str) -> dict[str, str]:
    """GitHub이 준 diff를 파일마다 나눈다."""
    parts = re.split(r"^(?=diff --git )", patch, flags=re.MULTILINE)
    return {re.match(r"diff --git a/(.+?) b/", part)[1]: part for part in parts if part}


def judge(
    apply: Callable, run_tests: Callable[[], bool], fixes: dict[str, str]
) -> dict[str, bool]:
    """고치지 않았을 때와 고쳤을 때마다 테스트를 통과하는지"""
    passed = {"before": run_tests()}
    for name, patch in fixes.items():
        apply(patch)
        passed[name] = run_tests()
        apply(patch, reverse=True)
    return passed


def is_valid(passed: dict[str, bool]) -> bool:
    return not passed["before"] and passed["pull_request"]


def run_case(case: Case, cache: Path, proposals: dict[str, dict[str, str]]) -> dict:
    runner = RUNNERS[case.repository]
    pattern = re.compile(runner.test_path)
    patch = _fetch_patch(case)
    if patch is None:
        return {"status": "pr_not_found"}
    patches = split_patch(patch)
    tests = [path for path in patches if pattern.fullmatch(path)]
    if not tests:
        return {"status": "no_tests"}

    log = cache / "logs" / f"{case.id.replace('/', '__')}.log"
    log.parent.mkdir(exist_ok=True)
    log.unlink(missing_ok=True)
    with checkout(cache, case) as root:
        workspace = Workspace(root, log)
        if not all(workspace.run(command) for command in runner.install):
            return {"status": "install_failed"}
        workspace.apply("".join(patches[path] for path in tests))
        command = runner.test.format(
            tests=" ".join(tests),
            test_folders=" ".join(
                sorted({f"./{Path(path).parent.as_posix()}" for path in tests})
            ),
        )
        fixes = {"pull_request": "".join(patches[path] for path in case.files)}
        # AI가 함께 고친 테스트는 PR의 테스트로 채점해야 하므로 뺀다.
        for name, changes in proposals.items():
            if fix := "".join(
                diff for path, diff in changes.items() if path not in tests
            ):
                fixes[name] = fix
        passed = judge(workspace.apply, lambda: workspace.run(command), fixes)
    return {"status": "valid" if is_valid(passed) else "invalid", "passed": passed}


def summarize(results: dict[str, dict]) -> dict:
    valid = [item["passed"] for item in results.values() if item["status"] == "valid"]
    return {
        "cases": len(results),
        "valid": len(valid),
        **{
            f"{name}_{result}": count
            for name in ("draft", "reviewed")
            for result, count in (
                ("proposed", sum(name in passed for passed in valid)),
                ("passed", sum(passed.get(name, False) for passed in valid)),
            )
        },
    }


def load_results(path: Path) -> dict[str, dict]:
    """평가 도구가 저장한 문항별 결과. 아직 재지 않았으면 비어 있다."""
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))["results"]


def _fetch_patch(case: Case) -> str | None:
    """저장소가 PR 기능을 끄면 예전 PR도 읽을 수 없다."""
    path = f"repos/{case.repository}/pulls/{case.pull_request}"
    accept = "Accept: application/vnd.github.diff"
    result = subprocess.run(["gh", "api", path, "-H", accept], capture_output=True)
    if result.returncode == 0:
        return result.stdout.decode()
    if b"HTTP 404" in result.stderr:
        return None
    raise RuntimeError(result.stderr.decode())


def main() -> None:
    cache = Config.from_env().data_dir / "evaluation"
    cache.mkdir(parents=True, exist_ok=True)
    # 분석 결과가 없으면 채점할 수 있는 문항인지만 확인한다.
    proposals = {"draft": load_results(ANALYSES), "reviewed": load_results(REVIEWS)}
    by_repository = defaultdict(list)
    for case in select(load_cases(cache, "small", with_issues=False)):
        by_repository[case.repository].append(case)

    def run(cases: list[Case]) -> dict[str, dict]:
        # 같은 저장소의 테스트는 같은 포트를 쓸 수 있어 하나씩 실행한다.
        results = {}
        for case in cases:
            changes = {
                name: items[case.id]["changes"]
                for name, items in proposals.items()
                if case.id in items
            }
            results[case.id] = run_case(case, cache, changes)
            print(case.id, results[case.id], flush=True)
        return results

    with ThreadPoolExecutor(max_workers=3) as executor:
        parts = list(executor.map(run, by_repository.values()))
    results = {case_id: item for part in parts for case_id, item in part.items()}
    summary = summarize(results)
    print(summary)
    RESULTS.write_text(
        json.dumps(
            {
                "measured_at": date.today().isoformat(),
                "summary": summary,
                "results": results,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    main()
