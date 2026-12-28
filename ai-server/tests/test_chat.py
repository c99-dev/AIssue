import json

import pytest

from app.core.exceptions import GenerationError
from app.generation.chat_service import MAX_TURNS

URL = "/repositories/pallets/flask/chat"
LOGIN = "src/auth/login.py"
READ_LOGIN = ("read_file", {"path": LOGIN, "start_line": 1, "end_line": 2})


@pytest.fixture
def ask(client, gemini):
    client.post("/repositories/pallets/flask/index", json={})

    def run(turns, question="verify_password는 무엇을 하나요?", history=()):
        gemini.turns = list(turns)
        messages = [*history, {"role": "user", "content": question}]
        response = client.post(URL, json={"messages": messages})
        assert response.status_code == 200
        assert response.mimetype == "application/x-ndjson"
        return [json.loads(line) for line in response.text.splitlines()]

    return run


def test_답변을_쓰는_대로_보내고_마지막에_전체와_근거를_보낸다(ask):
    events = ask([["비밀번호를 ", f"확인합니다. (`{LOGIN}:1-2`)"]])

    assert [event["type"] for event in events] == ["text", "text", "done"]
    assert events[-1] == {
        "type": "done",
        "answer": f"비밀번호를 확인합니다. (`{LOGIN}:1-2`)",
        "sources": [
            {
                "path": LOGIN,
                "start_line": 1,
                "end_line": 2,
                "github_url": f"https://github.com/pallets/flask/blob/{'a' * 40}/{LOGIN}#L1-L2",
            }
        ],
    }


def test_문서와_코드와_이전_대화를_함께_보낸다(ask, gemini):
    ask([["답변"]], history=[{"role": "assistant", "content": "이전 답변"}])

    prompt = gemini.prompts[0]
    assert "로그인 예제입니다." in prompt
    assert "1\tdef verify_password" in prompt
    assert "이전 답변" in prompt


def test_부족하면_코드를_더_읽고_무엇을_읽었는지_알린다(ask, gemini):
    events = ask([[READ_LOGIN], ["답변"]])

    assert events[0] == {
        "type": "step",
        "step": {"type": "read", "target": f"{LOGIN}:1-2"},
    }
    assert events[-1]["answer"] == "답변"
    assert "def verify_password" in gemini.conversations[0].results[0]


def test_도구를_부르기_전에_쓴_글은_답변에_넣지_않는다(ask):
    assert ask([["찾아보겠습니다.", READ_LOGIN], ["답변"]])[-1]["answer"] == "답변"


def test_마지막에는_도구_없이_답하게_한다(ask, gemini):
    events = ask([[READ_LOGIN]] * (MAX_TURNS - 1) + [["답변"]])

    assert events[-1]["type"] == "done"
    assert gemini.conversations[0].allowed == [True] * (MAX_TURNS - 1) + [False]


def test_저장소에_실제로_있는_위치만_근거로_쓴다(ask):
    answer = (
        f"{LOGIN}:2, {LOGIN}, src/none.py:1, {LOGIN}:99, src/billing.py:1-50 그리고 "
        "README.md:3을 보세요. src/auth/ 폴더와 1.2 버전은 파일이 아닙니다."
    )

    sources = ask([[answer]])[-1]["sources"]

    assert [
        (item["path"], item["start_line"], item["end_line"]) for item in sources
    ] == [
        (LOGIN, 2, 2),
        ("src/billing.py", 1, 2),
        ("README.md", None, None),
    ]
    assert sources[-1]["github_url"].endswith("/README.md")


@pytest.mark.parametrize(
    "turns",
    [[GenerationError("실패")], [[READ_LOGIN], GenerationError("실패")], [[" "]], [[]]],
)
def test_답변을_마치지_못하면_오류로_끝낸다(ask, turns):
    events = ask(turns)

    assert events[-1]["type"] == "error"
    assert events[-1]["error_code"] == "GENERATION_FAILED"
    assert all(event["type"] != "done" for event in events)


def test_예상하지_못한_오류의_내용은_보내지_않는다(ask):
    assert ask([RuntimeError("비밀")])[-1] == {
        "type": "error",
        "error_code": "INTERNAL_ERROR",
        "message": "서버 내부 오류가 발생했습니다.",
    }
