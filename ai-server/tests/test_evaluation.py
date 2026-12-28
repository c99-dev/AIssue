import pytest

from evaluation.build_dataset import is_source, to_case
from evaluation.evaluate import distinct, rank_of_answer, summarize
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
