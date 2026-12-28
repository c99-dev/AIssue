import pytest

from app import create_app
from app.core.config import Config
from app.core.exceptions import ConfigurationError
from app.core.security import TOKEN_HEADER

REPOSITORY = "/repositories/pallets/flask"


@pytest.fixture
def indexed(client):
    assert client.post(f"{REPOSITORY}/index", json={}).status_code == 202
    return client


def test_토큰이_없거나_틀리면_거부한다(client):
    for token in ("", "wrong", "한글"):
        response = client.post(
            f"{REPOSITORY}/index",
            json={},
            environ_overrides={
                "HTTP_X_INTERNAL_TOKEN": token.encode().decode("latin-1")
            },
        )
        assert response.status_code == 401


def test_토큰을_설정하지_않으면_서버가_뜨지_않는다(tmp_path):
    with pytest.raises(ConfigurationError):
        create_app(Config(data_dir=tmp_path))


def test_상태_확인은_토큰_없이_된다(client):
    response = client.get("/healthz", headers={TOKEN_HEADER: ""})

    assert response.json == {"status": "ok", "ai_configured": True}


def test_운영_기본값에서는_API_문서를_열지_않는다(client):
    assert client.get("/docs/").status_code == 404


def test_요청으로_받은_콜백_주소는_쓰지_않는다(client, callbacks, config):
    client.post(
        f"{REPOSITORY}/index",
        json={"callback_url": "http://169.254.169.254/"},
    )

    assert [call["url"] for call in callbacks] == [config.callback_url]


def test_잘못된_요청은_400으로_알린다(client):
    cases = [
        ("/repositories/-foo/bar/index", {}),
        (f"{REPOSITORY}/index", []),
        (f"{REPOSITORY}/index", {"user_id": "1"}),
        (f"{REPOSITORY}/index", {"max_source_mb": "1"}),
        (f"{REPOSITORY}/search", {"query": " "}),
        (f"{REPOSITORY}/search", {"query": "x" * 1001}),
        (f"{REPOSITORY}/chat", {"messages": []}),
        (f"{REPOSITORY}/issue-analysis", {}),
    ]
    for path, body in cases:
        response = client.post(path, json=body)
        assert response.status_code == 400, path
        assert response.json["error_code"] == "VALIDATION_ERROR"


def test_상태를_소유자까지_구분해_조회한다(indexed):
    found = indexed.get(f"{REPOSITORY}/status")
    missing = indexed.get("/repositories/someone/flask/status")

    assert found.json["status"] == "completed"
    assert missing.status_code == 404


def test_실패한_작업도_원인과_함께_조회된다(client, github):
    from app.core.exceptions import RepositoryTooLargeError

    github.error = RepositoryTooLargeError("너무 큼")
    client.post(f"{REPOSITORY}/index", json={})
    response = client.get(f"{REPOSITORY}/status")

    assert response.status_code == 200
    assert response.json["error_code"] == "REPOSITORY_SIZE_EXCEEDED"


def test_분석하지_않은_저장소는_404로_알린다(client):
    messages = [{"role": "user", "content": "질문"}]
    cases = [
        ("search", {"query": "x"}),
        ("issue-analysis", {"title": "제목"}),
        ("chat", {"messages": messages}),
    ]
    for path, body in cases:
        response = client.post(f"{REPOSITORY}/{path}", json=body)
        assert (response.status_code, response.json["error_code"]) == (
            404,
            "INDEX_NOT_FOUND",
        )


def test_질문에_문서와_코드를_함께_근거로_쓴다(indexed, gemini):
    gemini.responses = ["답변 --force | 표 |"]
    response = indexed.post(
        f"{REPOSITORY}/chat",
        json={
            "messages": [
                {"role": "user", "content": "이전 질문"},
                {"role": "assistant", "content": "이전 답변"},
                {"role": "user", "content": "verify_password는 무엇을 하나요?"},
            ],
        },
    )

    assert response.json["answer"] == "답변 --force | 표 |"
    assert response.json["sources"][0]["path"] == "src/auth/login.py"
    prompt = gemini.prompts[0]
    assert "로그인 예제입니다." in prompt
    assert "def verify_password" in prompt
    assert "이전 답변" in prompt


def test_이미_한국어인_설명은_AI를_부르지_않는다(client, gemini):
    response = client.post("/translations", json={"text": "경량 웹 프레임워크"})

    assert response.json["text"] == "경량 웹 프레임워크"
    assert gemini.prompts == []


def test_README_요약은_내용이_바뀔_때만_다시_만든다(indexed, gemini, git, source):
    def summarize():
        return indexed.post(f"{REPOSITORY}/readme-summary").json["summary"]

    gemini.responses = ["첫 요약", "새 요약"]
    assert summarize() == summarize() == "첫 요약"

    git.commit = "b" * 40
    (source / "src/billing.py").write_text("def refund(): ...\n", encoding="utf-8")
    indexed.post(f"{REPOSITORY}/index", json={})
    assert summarize() == "첫 요약"

    git.commit = "c" * 40
    (source / "README.md").write_text("# 바뀐 소개", encoding="utf-8")
    indexed.post(f"{REPOSITORY}/index", json={})
    assert summarize() == "새 요약"


def test_README가_없으면_AI를_부르지_않는다(client, gemini, source):
    (source / "README.md").unlink()
    client.post(f"{REPOSITORY}/index", json={})
    response = client.post(f"{REPOSITORY}/readme-summary")

    assert response.json == {"summary": None}
    assert gemini.prompts == []
