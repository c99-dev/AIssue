import shutil
import zlib
from dataclasses import replace

import numpy as np
import pytest

from app import create_app
from app.clients.gemini_conversation import ToolCall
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
        # 대화 한 번에 모델이 부를 도구. (이름, 인자) 목록의 목록이다.
        self.turns: list[list[tuple[str, dict]] | Exception] = []
        self.conversations: list[FakeConversation] = []

    def embed(self, texts, task, task_type=None, *, attempts=0):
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

    def start_conversation(self, prompt, tools, task, *, max_output_tokens=0):
        self.prompts.append(prompt)
        self.conversations.append(FakeConversation(self.turns))
        return self.conversations[-1]


class FakeConversation:
    def __init__(self, turns):
        self._turns = turns
        self.allowed: list[str | None] = []
        self.results: list[str] = []

    def request_calls(self, only=None):
        self.allowed.append(only)
        turn = self._turns.pop(0) if self._turns else []
        if isinstance(turn, Exception):
            raise turn
        return [ToolCall(name, arguments) for name, arguments in turn]

    def add_results(self, results):
        self.results.extend(result for _, result in results)


class FakeGitHub:
    error: Exception | None = None

    def ensure_indexable(self, repository):
        if self.error:
            raise self.error


class FakeGit:
    """로컬 폴더를 원격 저장소처럼 쓰는 대역"""

    def __init__(self, source):
        self.source = source
        self.commit = "a" * 40
        self.clones = 0

    def latest_commit(self, repository):
        return self.commit

    def clone(self, repository, destination):
        self.clones += 1
        shutil.copytree(self.source, destination)
        return self.commit


@pytest.fixture
def config(tmp_path):
    return Config(
        internal_api_token=TOKEN,
        callback_url="http://express.test/internal/analysis-complete",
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
    (root / "README.md").write_text("# 예제\n로그인 예제입니다.", encoding="utf-8")
    return root


@pytest.fixture
def gemini(config):
    return FakeGemini(config.embedding_dimension)


@pytest.fixture
def github():
    return FakeGitHub()


@pytest.fixture
def git(source):
    return FakeGit(source)


@pytest.fixture
def callbacks(monkeypatch):
    """Express로 보낸 콜백을 모은다."""
    sent = []

    class Response:
        ok = True
        status_code = 200

    def post(url, json, headers, **options):
        sent.append({"url": url, "json": json, "headers": headers})
        return Response()

    monkeypatch.setattr("app.clients.backend_client.requests.post", post)
    return sent


@pytest.fixture
def services(config, gemini, github, git, callbacks):
    services = build_services(config, gemini=gemini, github=github, git=git)
    # 작업을 요청한 스레드에서 바로 실행해 결과를 기다리지 않고 확인한다.
    services.indexing._executor.shutdown()
    services.indexing._executor = ImmediateExecutor()
    yield services
    services.jobs.close()
    services.usage.close()


class ImmediateExecutor:
    def submit(self, function, *arguments):
        function(*arguments)

    def shutdown(self, **options):
        pass


@pytest.fixture
def client(config, services):
    client = create_app(replace(config), services).test_client()
    client.environ_base[f"HTTP_{TOKEN_HEADER.upper().replace('-', '_')}"] = TOKEN
    return client
