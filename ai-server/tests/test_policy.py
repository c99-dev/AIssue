import json

import pytest

from app.core.exceptions import GenerationError
from app.generation.policy_reader import Document, find_ai_sections

URL = "/contribution-policy"
BANNED = """# Contributing

Run the tests before you open a pull request.

## AI-Generated Contributions

Such pull requests are closed on sight.

They must not be reopened.

## Setup

Clone the repository.
"""


def ask(client, *documents):
    items = [{"path": path, "content": content} for path, content in documents]
    return client.post(URL, json={"documents": items})


def answer(level="prohibited", evidence=2, summary="받지 않습니다."):
    return json.dumps({"level": level, "evidence": evidence, "summary": summary})


def test_근거는_AI가_옮긴_글이_아니라_원문을_돌려준다(client, gemini):
    gemini.responses = [answer()]

    response = ask(client, ("CONTRIBUTING.md", BANNED))

    assert response.json == {
        "level": "prohibited",
        "summary": "받지 않습니다.",
        "quote": "Such pull requests are closed on sight.",
        "path": "CONTRIBUTING.md",
    }
    assert "Clone the repository" not in gemini.prompts[0]


def test_인용문에서_제목_표시와_HTML은_뺀다(client, gemini):
    gemini.responses = [answer(evidence=1)]
    template = "<!-- Disclose AI use. -->\n- Tools: `[name]` <a@b.com>\n</details>"

    response = ask(client, (".github/PULL_REQUEST_TEMPLATE.md", template))

    assert response.json["quote"] == "Disclose AI use. \n- Tools: `[name]` <a@b.com>"


def test_AI가_나오지_않으면_AI를_부르지_않는다(client, gemini):
    response = ask(
        client, ("CONTRIBUTING.md", "Said maintainers: run `tox`."), ("a", "")
    )

    assert response.json["level"] == "unspecified"
    assert gemini.prompts == []


def test_기여_규칙이_아니면_근거_없이_알린다(client, gemini):
    gemini.responses = [answer("unspecified", 1, "개발 안내")]

    response = ask(client, ("AGENTS.md", "Coding agents must run lint."))

    assert response.json == {
        "level": "unspecified",
        "summary": "",
        "quote": None,
        "path": None,
    }


@pytest.mark.parametrize(
    "text",
    ["JSON이 아님", "[]", answer("maybe"), answer(evidence=0), answer(evidence=9)],
)
def test_판단을_믿을_수_없으면_실패로_알린다(client, gemini, text):
    gemini.responses = [text]
    assert ask(client, ("CONTRIBUTING.md", BANNED)).status_code == 502

    gemini.responses = [GenerationError("실패")]
    assert ask(client, ("CONTRIBUTING.md", BANNED)).status_code == 502


@pytest.mark.parametrize(
    ("path", "content", "count"),
    [
        ("CONTRIBUTING.rst", "AI tools\n========\n\n규칙 1\n\nOther\n=====\n\n본문", 2),
        ("template.md", "- [ ] **If AI tools were used**, I have disclosed them", 1),
        ("CONTRIBUTING.md", "Use of LLMs is fine.\r\n\r\nThanks", 1),
        (".github/AI_POLICY.md", "# Policy\n\n첫 문단\n\n둘째 문단", 3),
        ("CONTRIBUTING.md", "We said the main domain is available.", 0),
    ],
)
def test_AI가_나오는_부분만_고른다(path, content, count):
    assert len(find_ai_sections(Document(path, content))) == count
