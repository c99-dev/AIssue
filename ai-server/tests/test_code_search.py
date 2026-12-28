import numpy as np
import pytest

from app.core.exceptions import EmbeddingError
from app.core.repository import RepositoryRef
from app.search.code_search import merge_rankings
from app.search.embedder import CodeEmbedder, normalize
from app.search.keyword_index import KeywordIndex, tokenize
from app.search.vector_store import VectorStore
from app.source.code_chunk import CodeChunk
from app.source.code_snapshot import CodeSnapshot
from app.usage.ai_task import AiTask, Feature

TASK = AiTask(Feature.ISSUE_ANALYSIS)
CHUNKS = [
    CodeChunk("src/config.py", 1, 2, "def from_object(self, obj): ..."),
    CodeChunk("src/auth/login.py", 40, 44, "def verify(user): ..."),
    CodeChunk("src/views.py", 1, 3, "def index(): ..."),
    CodeChunk("tests/test_config.py", 1, 3, "def test_from_object(): ..."),
]


@pytest.fixture
def snapshot():
    return CodeSnapshot(RepositoryRef("a", "b"), "c", {}, {}, CHUNKS)


@pytest.fixture
def search(services):
    return services.issues._search


def test_식별자를_원형과_낱말로_함께_찾는다():
    assert tokenize("app.config.from_object()") == [
        "app", "config", "from_object", "from", "object",
    ]  # fmt: skip
    assert "getusername" in tokenize("getUserName") and "user" in tokenize(
        "getUserName"
    )


def test_함수명과_파일_경로로_코드를_찾는다():
    index = KeywordIndex(CHUNKS[:3])

    assert index.search("app.config.from_object() fails", 3)[0] == 0
    assert index.search('File "auth/login.py:42"', 3)[0] == 1
    assert index.search("한글만 있는 질문", 3) == []
    assert KeywordIndex([]).search("x", 3) == []


def test_제목의_낱말을_본문보다_중요하게_본다():
    index = KeywordIndex(CHUNKS[:3])
    body = "verify user login auth"

    assert index.search(f"from_object {body}", 1) == [1]
    assert index.search(body, 1, emphasis="from_object") == [0]


def test_낱말이_겹치는_코드만_임베딩한다(search, snapshot, gemini):
    found = search.search(snapshot, "from_object is broken", TASK, top_k=5)

    assert [chunk.path for chunk in found] == ["src/config.py"]
    assert len(gemini.embedded) == 2  # 후보 하나와 질의


def test_겹치는_낱말이_없으면_AI를_부르지_않는다(search, snapshot, gemini):
    assert search.search(snapshot, "없는 낱말", TASK, top_k=5) == []
    assert gemini.embedded == []


def test_테스트는_따로_낱말로만_찾는다(search, snapshot, gemini):
    found = search.search_tests(snapshot, "from_object", top_k=5)

    assert [chunk.path for chunk in found] == ["tests/test_config.py"]
    assert gemini.embedded == []


def test_두_순위에서_모두_앞선_것이_먼저_온다():
    assert merge_rankings([[0, 1, 2], [1, 2, 0]])[0] == 1


@pytest.fixture
def vectors(tmp_path):
    store = VectorStore(tmp_path / "vectors.db", limit=2)
    yield store
    store.close()


def test_한_번_임베딩한_코드는_다시_부르지_않는다(config, gemini, vectors):
    embedder = CodeEmbedder(gemini, config, vectors)
    first = embedder.embed_chunks(CHUNKS[:2], TASK)
    # 순서가 바뀌거나 같은 조각이 겹쳐도 요청한 순서대로 돌려준다.
    again = embedder.embed_chunks([CHUNKS[1], CHUNKS[0], CHUNKS[1]], TASK)

    assert len(gemini.embedded) == 2
    assert np.array_equal(again, first[[1, 0, 1]])


def test_임베딩에_실패하면_저장하지_않는다(config, gemini, vectors):
    embedder = CodeEmbedder(gemini, config, vectors)
    gemini.embedding_error = EmbeddingError("실패")
    with pytest.raises(EmbeddingError):
        embedder.embed_chunks(CHUNKS[:1], TASK)

    gemini.embedding_error = None
    assert embedder.embed_chunks(CHUNKS[:1], TASK).shape == (1, 256)


def test_상한을_넘으면_먼저_넣은_벡터부터_지운다(vectors):
    for key in "abc":
        vectors.put({key: normalize([[1, 0]])[0]})

    assert set(vectors.get(["a", "b", "c"])) == {"b", "c"}
