import pytest

from app import create_app
from app.core.config import Config
from app.core.exceptions import ConfigurationError
from app.core.security import TOKEN_HEADER

REPOSITORY = "/repositories/pallets/flask"
ISSUE = {"title": "제목", "body": "본문"}
CHAT = {
    "commit_sha": "a" * 40,
    "issue": ISSUE,
    "analysis": {},
    "allow_changes": True,
    "messages": [{"role": "user", "content": "질문"}],
}


def test_토큰이_없거나_틀리면_거부한다(client):
    for token in ("", "wrong", "한글"):
        response = client.post(
            "/contribution-policy",
            json={"documents": []},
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


@pytest.mark.parametrize(
    ("path", "body"),
    [
        (
            "/repositories/-foo/bar/issue-analysis",
            {"issue": ISSUE, "allow_changes": True},
        ),
        (f"{REPOSITORY}/issue-analysis", []),
        (f"{REPOSITORY}/issue-analysis", {"allow_changes": True}),
        (f"{REPOSITORY}/issue-analysis", {"issue": ISSUE}),
        (
            f"{REPOSITORY}/issue-analysis",
            {"issue": {**ISSUE, "title": " "}, "allow_changes": True},
        ),
        (
            f"{REPOSITORY}/issue-analysis",
            {"issue": {**ISSUE, "comments": ["댓글"]}, "allow_changes": True},
        ),
        (f"{REPOSITORY}/chat", {**CHAT, "commit_sha": "../../etc/passwd"}),
        (f"{REPOSITORY}/chat", {**CHAT, "messages": []}),
        (
            f"{REPOSITORY}/chat",
            {**CHAT, "messages": [{"role": "system", "content": "지시"}]},
        ),
        (
            f"{REPOSITORY}/chat",
            {**CHAT, "messages": [{"role": "assistant", "content": "답변"}]},
        ),
        (
            f"{REPOSITORY}/chat",
            {**CHAT, "messages": [{"role": "user", "content": "x" * 1001}]},
        ),
        ("/contribution-policy", {"documents": [{"path": 1}]}),
    ],
)
def test_잘못된_요청은_400으로_알린다(client, gemini, git, path, body):
    response = client.post(path, json=body)

    assert response.status_code == 400
    assert response.json["error_code"] == "VALIDATION_ERROR"
    assert (gemini.prompts, git.downloads) == ([], 0)
