import json
import shutil
import zlib
from dataclasses import replace

import numpy as np
import pytest

from app import create_app
from app.clients.gemini_conversation import AnswerStream, ToolCall
from app.container import build_services
from app.core.config import Config
from app.core.exceptions import GenerationError
from app.core.security import TOKEN_HEADER
from app.search.keyword_index import tokenize

TOKEN = "test-token"


class FakeGemini:
    """낱말이 겹칠수록 가까운 벡터를 돌려주는 대역. 외부 호출이 없다."""

    is_configured = True

    def __init__(self, dimension: int):
        self.dimension = dimension
        self.embedded: list[str] = []
        self.prompts: list[str] = []
        self.responses: list[str | Exception] = []
        self.embedding_error: Exception | None = None
        # 모델이 한 번에 돌려줄 것. (이름, 인자)는 부를 도구, 글자는 답변 조각이다.
        self.turns: list[list[tuple[str, dict] | str] | Exception] = []
        self.conversations: list[FakeConversation] = []

    def embed(self, texts, task):
        if self.embedding_error:
            raise self.embedding_error
        self.embedded.extend(texts)
        vectors = np.full((len(texts), self.dimension), 1e-3)
        for row, text in enumerate(texts):
            for token in tokenize(text):
                vectors[row, zlib.crc32(token.encode()) % self.dimension] += 1
        return vectors.tolist()

    def generate(self, prompt, task, *, schema=None, max_output_tokens=0):
        self.prompts.append(prompt)
        response = self.responses.pop(0) if self.responses else GenerationError("없음")
        if isinstance(response, Exception):
            raise response
        return response

    def start_conversation(
        self, prompt, tools, task, *, max_output_tokens=0, thinking_level=None
    ):
        self.prompts.append(prompt)
        self.conversations.append(FakeConversation(self.turns, tools))
        return self.conversations[-1]


class FakeConversation:
    def __init__(self, turns, tools):
        self._turns = turns
        self.tools = tools
        self.allowed: list[list[str] | bool] = []
        self.results: list[str] = []

    def request_calls(self, allowed):
        self.allowed.append(allowed)
        return _calls(self._next_turn())

    def stream(self, *, can_call):
        self.allowed.append(can_call)

        def texts():
            turn = self._next_turn()
            yield from (item for item in turn if isinstance(item, str))
            answer.calls = _calls(turn)

        answer = AnswerStream(texts())
        return answer

    def _next_turn(self):
        turn = self._turns.pop(0) if self._turns else []
        if isinstance(turn, Exception):
            raise turn
        return turn

    def add_results(self, results):
        self.results.extend(result for _, result in results)


def _calls(turn):
    return [ToolCall(*item) for item in turn if not isinstance(item, str)]


class FakeGit:
    """로컬 폴더를 원격 저장소처럼 쓰는 대역"""

    def __init__(self, source):
        self.source = source
        self.commit = "a" * 40
        self.downloads = 0
        self.error: Exception | None = None

    def latest_commit(self, repository):
        if self.error:
            raise self.error
        return self.commit

    def checkout(self, repository, commit, destination):
        self.downloads += 1
        shutil.copytree(self.source, destination)


@pytest.fixture
def config(tmp_path):
    return Config(
        internal_api_token=TOKEN,
        gemini_api_key="unused",
        embedding_dimension=256,
        data_dir=tmp_path / "data",
    )


@pytest.fixture
def source(tmp_path):
    """작은 예제 저장소"""
    root = tmp_path / "source"
    (root / "src/auth").mkdir(parents=True)
    (root / "src/auth/login.py").write_text(
        "def verify_password(user, password):\n    return user.check(password)\n",
        encoding="utf-8",
    )
    (root / "src/billing.py").write_text(
        "def create_invoice(order):\n    return order.total\n", encoding="utf-8"
    )
    (root / "tests").mkdir()
    (root / "tests/test_login.py").write_text(
        "def test_verify_password():\n    assert verify_password(user, 'x')\n",
        encoding="utf-8",
    )
    (root / "README.md").write_text("# 예제\n로그인 예제입니다.", encoding="utf-8")
    return root


@pytest.fixture
def gemini(config):
    return FakeGemini(config.embedding_dimension)


@pytest.fixture
def git(source):
    return FakeGit(source)


@pytest.fixture
def services(config, gemini, git):
    services = build_services(config, gemini=gemini, git=git)
    yield services
    services.usage.close()
    services.vectors.close()


@pytest.fixture
def client(config, services):
    client = create_app(replace(config), services).test_client()
    client.environ_base[f"HTTP_{TOKEN_HEADER.upper().replace('-', '_')}"] = TOKEN
    return client


def read_events(response) -> list[dict]:
    assert response.status_code == 200
    assert response.mimetype == "application/x-ndjson"
    return [json.loads(line) for line in response.text.splitlines()]
