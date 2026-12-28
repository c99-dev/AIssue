import pytest

from evaluation.build_dataset import is_source, to_case
from evaluation.evaluate_analysis import changed_lines, judge, summarize_analyses
from evaluation.evaluate_search import distinct, rank_of_answer, summarize
from evaluation.legacy import preprocess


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


def test_고친_파일의_순위로_적중률을_계산한다():
    files = distinct(["a.py", "a.py", "b.py", "c.py"])
    assert rank_of_answer(files, frozenset({"b.py", "c.py"})) == 2
    assert rank_of_answer(files, frozenset({"z.py"})) is None

    assert summarize([1, 2, 4, None]) == {
        "cases": 4,
        "hit@1": 0.25,
        "hit@3": 0.5,
        "hit@5": 0.75,
        "mrr": 0.438,
    }


def test_예전_방식은_질의의_기호를_지운다():
    assert preprocess("app.config.from_object() 오류") == ("appconfigfrom_object 오류")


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

    assert summarize_analyses([found, missed]) == {
        "cases": 2,
        "first_file_correct": 1,
        "file_found": 1,
        "changed_line_shown": 1,
        "shown_lines": 16,
    }
