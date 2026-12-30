import re

import pytest

from app.core.repository import RepositoryRef
from app.generation.code_changes import apply_changes
from app.source.code_snapshot import CodeSnapshot
from evaluation import evaluate_review, run_pr_tests
from evaluation.build_dataset import is_source, to_case
from evaluation.judging import changed_lines, judge, summarize


def pull_request(**changes):
    issue = {
        "number": 7,
        "createdAt": "2026-01-01T00:00:00Z",
        "body": "오류를 재현하는 방법과 기대한 동작을 자세히 적은 이슈 본문입니다. "
        * 3,
        "repository": {"nameWithOwner": "owner/repo"},
        **changes.pop("issue", {}),
    }
    files = changes.pop("files", [("src/app.py", "MODIFIED")])
    return {
        "number": 9,
        "createdAt": "2026-01-02T00:00:00Z",
        "baseRefOid": "abc",
        "files": {
            "totalCount": len(files),
            "nodes": [{"path": path, "changeType": kind} for path, kind in files],
        },
        "closingIssuesReferences": {"totalCount": 1, "nodes": [issue]},
        **changes,
    }


def test_테스트와_문서를_뺀_수정_파일을_정답으로_쓴다():
    pull = pull_request(
        files=[
            ("src/app.py", "MODIFIED"),
            ("tests/test_app.py", "ADDED"),
            ("CHANGES.rst", "MODIFIED"),
        ]
    )

    assert to_case("owner/repo", pull) == {
        "repository": "owner/repo",
        "issue": 7,
        "pull_request": 9,
        "commit": "abc",
        "files": ["src/app.py"],
    }


@pytest.mark.parametrize(
    "changes",
    [
        {"files": [("README.md", "MODIFIED")]},
        {"files": [("src/new.py", "ADDED")]},
        {"files": [(f"src/{i}.py", "MODIFIED") for i in range(4)]},
        {"issue": {"body": "짧은 본문"}},
        {"issue": {"createdAt": "2026-01-03T00:00:00Z"}},
        {"issue": {"repository": {"nameWithOwner": "other/repo"}}},
        {"closingIssuesReferences": {"totalCount": 2, "nodes": []}},
    ],
)
def test_조건에_맞지_않는_PR은_뺀다(changes):
    assert to_case("owner/repo", pull_request(**changes)) is None


def test_소스_파일만_고른다():
    assert is_source("lib/core/Axios.js")
    assert is_source("context.go")
    assert not is_source("context_test.go")
    assert not is_source("examples/app.py")
    assert not is_source("dist/axios.js")


def test_diff에서_고친_줄을_고치기_전_줄_번호로_찾는다():
    patch = "@@ -2,3 +2,3 @@ def a():\n b\n-c\n+C\n d\n@@ -8,2 +8,3 @@\n h\n+new\n i"

    assert changed_lines(patch, list("abcdefghij")) == {3, 8}


def test_줄이_밀렸으면_같은_코드가_있는_곳으로_맞춘다():
    patch = "@@ -1,2 +1,1 @@\n-c\n d"

    assert changed_lines(patch, list("abcdefcd")) == {3}


def test_고친_파일과_줄을_짚었는지_판정한다():
    changes = {"a.py": {10}}
    snippet = {"path": "a.py", "start_line": 5, "end_line": 10}

    assert judge(["b.py", "a.py"], [snippet], changes) == {
        "file_rank": 2,
        "shows_changed_line": True,
        "shown_lines": 6,
    }
    other = {**snippet, "path": "b.py"}
    before = {**snippet, "end_line": 9}
    assert judge(["b.py"], [other, before], changes) == {
        "file_rank": None,
        "shows_changed_line": False,
        "shown_lines": 11,
    }


def test_분석_결과를_문항_수와_평균으로_요약한다():
    found = {"file_rank": 1, "shows_changed_line": True, "shown_lines": 10}
    missed = {"file_rank": None, "shows_changed_line": False, "shown_lines": 21}

    assert summarize([found, missed]) == {
        "cases": 2,
        "first_file_correct": 1,
        "file_found": 1,
        "changed_line_shown": 1,
        "shown_lines": 16,
    }


def test_PR의_diff를_파일마다_나눈다():
    patch = (
        "diff --git a/src/a.py b/src/a.py\n--- a/src/a.py\n+++ b/src/a.py\n"
        "@@ -1 +1 @@\n-1\n+2\n"
        "diff --git a/tests/test_a.py b/tests/test_a.py\nnew file mode 100644\n"
    )

    parts = run_pr_tests.split_patch(patch)

    assert list(parts) == ["src/a.py", "tests/test_a.py"]
    assert "".join(parts.values()) == patch


def test_수정안을_하나씩_원본에_적용해_테스트한다():
    applied = []

    def apply(patch, reverse=False):
        applied.remove(patch) if reverse else applied.append(patch)

    passed = run_pr_tests.judge(
        apply, lambda: applied == ["PR"], {"pull_request": "PR", "draft": "AI"}
    )

    assert passed == {"before": False, "pull_request": True, "draft": False}
    assert applied == []


@pytest.mark.parametrize(
    ("before", "pull_request", "valid"),
    [(False, True, True), (True, True, False), (False, False, False)],
)
def test_PR의_수정으로만_통과하는_문항을_채점한다(before, pull_request, valid):
    passed = {"before": before, "pull_request": pull_request}
    assert run_pr_tests.is_valid(passed) is valid


def test_수정안을_내지_않은_문항은_통과하지_못한_것으로_센다():
    failed = {"before": False, "pull_request": True}
    fixed = {**failed, "draft": False, "reviewed": True}
    results = {
        "a": {"status": "valid", "passed": fixed},
        "b": {"status": "valid", "passed": failed},
        "c": {"status": "no_tests"},
    }

    assert run_pr_tests.summarize(results) == {
        "cases": 3, "valid": 2, "draft_proposed": 1, "draft_passed": 0,
        "reviewed_proposed": 1, "reviewed_passed": 1,
    }  # fmt: skip


def test_저장한_diff를_되돌리면_같은_수정이_된다():
    code = {"a.py": "\n".join(f"v{number} = {number}" for number in range(30))}
    snapshot = CodeSnapshot(RepositoryRef("a", "b"), "c" * 40, code, {}, [])
    edits = [("a.py", "v2 = 2", "v2 = 3"), ("a.py", "v29 = 29", "v29 = 0")]
    changes = [
        dict(zip(("path", "old_code", "new_code"), edit, strict=True))
        for edit in [*edits, ("b.py", "", "x = 1\n")]
    ]
    draft = apply_changes(snapshot, changes)

    diffs = {change.path: change.diff for change in draft}

    assert apply_changes(snapshot, evaluate_review.to_changes(diffs)) == draft


def test_점검_결과를_요약한다():
    results = {
        name: {"status": status, "cost_usd": cost, "seconds": 10}
        for name, status, cost in (("a", "kept", 0.01), ("b", "revised", 0.02))
    }

    assert evaluate_review.summarize(results) == {
        "cases": 2, "kept": 1, "revised": 1, "dropped": 0,
        "cost_usd": 0.015, "seconds": 10,
    }  # fmt: skip


@pytest.mark.parametrize(
    ("repository", "test", "other"),
    [
        ("pallets/click", "tests/test_types/test_Path.py", "tests/typing/typing_a.py"),
        ("axios/axios", "tests/unit/core/a.test.js", "tests/browser/a.browser.test.js"),
        ("expressjs/express", "test/req.fresh.js", "test/support/env.js"),
        ("gin-gonic/gin", "ginS/gins_test.go", "ginS/gins.go"),
    ],
)
def test_저장소마다_실행할_수_있는_테스트만_고른다(repository, test, other):
    pattern = run_pr_tests.RUNNERS[repository].test_path

    assert re.fullmatch(pattern, test)
    assert not re.fullmatch(pattern, other)
