from dataclasses import replace

import numpy as np
import pytest

from app.core.exceptions import IndexNotFoundError
from app.core.repository import RepositoryRef
from app.search.code_chunk import CodeChunk
from app.search.embedder import normalize
from app.search.index_store import IndexStore
from app.search.keyword_index import KeywordIndex, tokenize

REPOSITORY = RepositoryRef("pallets", "flask")
CHUNKS = [
    CodeChunk("src/config.py", 1, 2, "def from_object(self, obj): ..."),
    CodeChunk("src/auth/login.py", 40, 44, "def verify(user): ..."),
    CodeChunk("src/views.py", 1, 3, "def index(): ..."),
]


@pytest.fixture
def store(config):
    config = replace(config, embedding_dimension=3)
    store = IndexStore(config)
    store.save(REPOSITORY, "c1", CHUNKS, normalize(np.eye(3)), {})
    return store


def test_식별자를_원형과_낱말로_함께_찾는다():
    assert tokenize("app.config.from_object()") == [
        "app", "config", "from_object", "from", "object",
    ]  # fmt: skip
    assert "getusername" in tokenize("getUserName") and "user" in tokenize(
        "getUserName"
    )


def test_함수명과_파일_경로로_코드를_찾는다():
    index = KeywordIndex(CHUNKS)

    assert index.search("app.config.from_object() fails", 3)[0] == 0
    assert index.search('File "auth/login.py:42"', 3)[0] == 1
    assert index.search("한글만 있는 질문", 3) == []


def test_벡터_검색은_가장_가까운_순서로_돌려준다(store):
    hits = store.load(REPOSITORY).search(normalize([[0.1, 0.2, 1.0]]), top_k=2)

    assert [hit.chunk.path for hit in hits] == ["src/views.py", "src/auth/login.py"]
    assert hits[0].similarity == pytest.approx(0.976, abs=0.001)


def test_키워드_순위를_합치면_정확한_이름이_올라온다(store):
    vector = normalize([[0.3, 0.2, 1.0]])
    index = store.load(REPOSITORY)

    assert index.search(vector, 1)[0].chunk.path == "src/views.py"
    combined = index.search(vector, 1, keywords="from_object")
    assert combined[0].chunk.path == "src/config.py"


@pytest.mark.parametrize(
    "change",
    [
        {"embedding_model": "other-model"},
        {"embedding_dimension": 4},
        {"chunk_size": 999},
    ],
)
def test_설정이_다른_인덱스는_쓰지_않는다(config, store, change):
    changed = IndexStore(replace(config, **{"embedding_dimension": 3, **change}))

    assert changed.commit_of(REPOSITORY) is None
    with pytest.raises(IndexNotFoundError):
        changed.load(REPOSITORY)


def test_새로_저장하면_열어_둔_인덱스도_바뀐다(store):
    store.load(REPOSITORY)
    store.save(REPOSITORY, "c2", CHUNKS[:1], normalize([[1, 0, 0]]), {})

    index = store.load(REPOSITORY)
    assert (index.commit, len(index.chunks)) == ("c2", 1)


def test_저장하고_나면_임시_폴더가_남지_않는다(config, store):
    folder = REPOSITORY.path_in(config.data_dir / "indexes")

    assert [path.name for path in folder.parent.iterdir()] == ["flask"]


def test_임베딩하지_않은_조각은_키워드로만_찾는다(store):
    store.save(REPOSITORY, "c2", CHUNKS, normalize([[1, 0, 0], [0, 1, 0]]), {})
    index = store.load(REPOSITORY)
    question = normalize([[0, 0, 1]])

    assert len(index.search(question, 3)) == 2
    hits = index.search(question, 3, keywords="views index")
    found = {hit.chunk.path: hit.similarity for hit in hits}
    assert found["src/views.py"] is None
    assert len(index.vectors_by_content()) == 2
