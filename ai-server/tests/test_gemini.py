import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from types import SimpleNamespace

import numpy as np
import pytest

from app.clients.gemini_client import GeminiClient
from app.core.exceptions import ConfigurationError, EmbeddingError, GenerationError
from app.search.code_chunk import CodeChunk
from app.search.embedder import CodeEmbedder


class FakeModels:
    def __init__(self, text="답변", merge=False, error=None):
        self.text, self.merge, self.error = text, merge, error
        self.calls = []

    def embed_content(self, *, model, contents, config):
        self.calls.append((model, contents, config))
        if self.error:
            raise self.error
        count = 1 if self.merge else len(contents)
        embeddings = [SimpleNamespace(values=[3.0, 4.0]) for _ in range(count)]
        return SimpleNamespace(embeddings=embeddings)

    def generate_content(self, *, model, contents, config):
        self.calls.append((model, contents, config))
        if self.error:
            raise self.error
        return SimpleNamespace(text=self.text)


def service(config, **options):
    models = FakeModels(**options)
    return GeminiClient(config, SimpleNamespace(models=models)), models


def test_텍스트마다_따로_감싸서_임베딩을_요청한다(config):
    gemini, models = service(config)

    assert len(gemini.embed(["a", "b"])) == 2
    _, contents, options = models.calls[0]
    assert [content.parts[0].text for content in contents] == ["a", "b"]
    assert options.output_dimensionality == config.embedding_dimension


def test_인덱싱은_분당_한도가_풀릴_때까지_기다리고_질의는_빨리_실패한다(config):
    gemini, models = service(config)
    embedder = CodeEmbedder(gemini, config)

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "코드", "Login.check")])
    embedder.embed_query("질문")

    document, query = (call[2].http_options.retry_options for call in models.calls)
    waits = [
        min(document.initial_delay * 2**count, document.max_delay)
        for count in range(document.attempts - 1)
    ]
    assert sum(waits) > 60
    assert query.attempts == config.gemini_max_attempts


def test_임베딩이_하나로_합쳐지면_실패로_본다(config):
    gemini, _ = service(config, merge=True)

    with pytest.raises(EmbeddingError):
        gemini.embed(["a", "b"])


def test_생성_실패와_빈_답변은_정상_결과로_돌려주지_않는다(config):
    for options in (
        {"error": RuntimeError("한도 초과")},
        {"text": " "},
        {"text": None},
    ):
        gemini, _ = service(config, **options)
        with pytest.raises(GenerationError):
            gemini.generate("질문")


def test_키가_없으면_원인을_알_수_있다(config):
    gemini = GeminiClient(replace(config, gemini_api_key=""))

    assert not gemini.is_configured
    with pytest.raises(ConfigurationError):
        gemini.generate("질문")


def test_새_모델은_용도를_본문에_적는다(config):
    gemini, models = service(config)
    embedder = CodeEmbedder(gemini, config)

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "x = 1")])
    vector = embedder.embed_query("x는 무엇인가")

    texts = [contents[0].parts[0].text for _, contents, _ in models.calls]
    assert texts == [
        "title: a.py | text: x = 1",
        "task: code retrieval | query: x는 무엇인가",
    ]
    assert all(options.task_type is None for _, _, options in models.calls)
    assert np.allclose(vector, [[0.6, 0.8]])


def test_예전_모델은_용도를_설정값으로_넘긴다(config):
    config = replace(config, embedding_model="gemini-embedding-001")
    gemini, models = service(config)
    embedder = CodeEmbedder(gemini, config)

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "x = 1")])
    embedder.embed_query("x")

    assert [options.task_type for _, _, options in models.calls] == [
        "RETRIEVAL_DOCUMENT",
        "CODE_RETRIEVAL_QUERY",
    ]


def test_여러_묶음의_순서를_지킨다(config):
    class Ordered:
        def embed(self, texts, task_type=None, *, attempts=0):
            return [[float(text.rsplit(" ", 1)[1]) + 1, 1.0] for text in texts]

    embedder = CodeEmbedder(Ordered(), replace(config, embedding_batch_size=2))
    vectors = embedder.embed_documents(
        [CodeChunk("f", 1, 1, str(number)) for number in range(7)]
    )

    ratios = vectors[:, 0] / vectors[:, 1]
    assert np.allclose(ratios, np.arange(7) + 1)


def test_동시에_처음_호출해도_클라이언트는_하나다(config, monkeypatch):
    created = []

    def slow_client(**_options):
        time.sleep(0.02)
        created.append(SimpleNamespace(models=FakeModels()))
        return created[-1]

    monkeypatch.setattr("app.clients.gemini_client.genai.Client", slow_client)
    gemini = GeminiClient(replace(config, gemini_api_key="test"))
    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(gemini.generate, ["질문"] * 8))

    assert len(created) == 1
