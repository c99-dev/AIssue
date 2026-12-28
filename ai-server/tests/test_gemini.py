import time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from types import SimpleNamespace

import numpy as np
import pytest
from google.genai import types

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Tool, ToolCall
from app.core.exceptions import ConfigurationError, EmbeddingError, GenerationError
from app.core.repository import RepositoryRef
from app.search.code_chunk import CodeChunk
from app.search.embedder import CodeEmbedder
from app.usage.ai_task import AiTask, Feature
from app.usage.pricing import TokenUsage


class FakeModels:
    def __init__(self, text="답변", merge=False, error=None, content=None):
        self.text, self.merge, self.error = text, merge, error
        self.content = content
        self.calls = []

    def embed_content(self, *, model, contents, config):
        self.calls.append((model, contents, config))
        if self.error:
            raise self.error
        count = 1 if self.merge else len(contents)
        embeddings = [types.ContentEmbedding(values=[3.0, 4.0]) for _ in range(count)]
        return types.EmbedContentResponse(embeddings=embeddings)

    def generate_content(self, *, model, contents, config):
        # 대화는 같은 목록에 이어 붙이므로 보낸 순간의 내용을 남긴다.
        self.calls.append((model, list(contents), config))
        if self.error:
            raise self.error
        return SimpleNamespace(
            text=self.text,
            candidates=[SimpleNamespace(content=self.content)],
            usage_metadata=types.GenerateContentResponseUsageMetadata(
                prompt_token_count=100,
                cached_content_token_count=40,
                candidates_token_count=7,
                thoughts_token_count=3,
            ),
        )

    def generate_content_stream(self, *, model, contents, config):
        """글을 한 글자씩 나눠 보내고, 토큰 합계는 응답마다 늘어난다."""
        self.calls.append((model, list(contents), config))
        parts = (
            self.content.parts
            if self.content
            else [types.Part(text=c) for c in self.text]
        )
        for number, part in enumerate(parts, start=1):
            yield types.GenerateContentResponse(
                candidates=[types.Candidate(content=types.Content(parts=[part]))],
                usage_metadata=types.GenerateContentResponseUsageMetadata(
                    prompt_token_count=100, candidates_token_count=number
                ),
            )
        if self.error:
            raise self.error


TASK = AiTask(Feature.CODE_SEARCH, RepositoryRef("pallets", "click"))


class FakeUsage:
    def __init__(self):
        self.records = []

    def record(self, task, model, usage, *, seconds, is_success):
        self.records.append((task, model, usage, is_success))


def service(config, **options):
    models = FakeModels(**options)
    return GeminiClient(config, FakeUsage(), SimpleNamespace(models=models)), models


def test_텍스트마다_따로_감싸서_임베딩을_요청한다(config):
    gemini, models = service(config)

    assert len(gemini.embed(["a", "b"], TASK)) == 2
    _, contents, options = models.calls[0]
    assert [content.parts[0].text for content in contents] == ["a", "b"]
    assert options.output_dimensionality == config.embedding_dimension


def test_인덱싱은_분당_한도가_풀릴_때까지_기다리고_질의는_빨리_실패한다(config):
    gemini, models = service(config)
    embedder = CodeEmbedder(gemini, config)

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "코드", "Login.check")], TASK)
    embedder.embed_query("질문", TASK)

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
        gemini.embed(["a", "b"], TASK)


def test_생성_실패와_빈_답변은_정상_결과로_돌려주지_않는다(config):
    for options in (
        {"error": RuntimeError("한도 초과")},
        {"text": " "},
        {"text": None},
    ):
        gemini, _ = service(config, **options)
        with pytest.raises(GenerationError):
            gemini.generate("질문", TASK)


def test_키가_없으면_원인을_알_수_있다(config):
    gemini = GeminiClient(replace(config, gemini_api_key=""), FakeUsage())

    assert not gemini.is_configured
    with pytest.raises(ConfigurationError):
        gemini.generate("질문", TASK)


def test_새_모델은_용도를_본문에_적는다(config):
    gemini, models = service(config)
    embedder = CodeEmbedder(gemini, config)

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "x = 1")], TASK)
    vector = embedder.embed_query("x는 무엇인가", TASK)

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

    embedder.embed_documents([CodeChunk("a.py", 1, 1, "x = 1")], TASK)
    embedder.embed_query("x", TASK)

    assert [options.task_type for _, _, options in models.calls] == [
        "RETRIEVAL_DOCUMENT",
        "CODE_RETRIEVAL_QUERY",
    ]


def test_여러_묶음의_순서를_지킨다(config):
    class Ordered:
        def embed(self, texts, task, task_type=None, *, attempts=0):
            return [[float(text.rsplit(" ", 1)[1]) + 1, 1.0] for text in texts]

    embedder = CodeEmbedder(Ordered(), replace(config, embedding_batch_size=2))
    vectors = embedder.embed_documents(
        [CodeChunk("f", 1, 1, str(number)) for number in range(7)], TASK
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
    gemini = GeminiClient(replace(config, gemini_api_key="test"), FakeUsage())
    with ThreadPoolExecutor(max_workers=8) as executor:
        list(executor.map(lambda _: gemini.generate("질문", TASK), range(8)))

    assert len(created) == 1


def test_도구를_쓰는_대화는_모델이_보낸_내용을_그대로_돌려보낸다(config):
    answer = types.Content(
        role="model",
        parts=[
            types.Part(
                function_call=types.FunctionCall(id="1", name="read", args={"a": 1}),
                thought_signature=b"signature",
            ),
            types.Part(function_call=types.FunctionCall(id="2", name="read")),
        ],
    )
    gemini, models = service(config, content=answer)
    tool = Tool("read", "읽는다", {"type": "object", "properties": {}})
    conversation = gemini.start_conversation("질문", [tool], TASK)

    calls = conversation.request_calls()
    conversation.add_results([(call, f"결과 {call.id}") for call in calls])
    conversation.request_calls(only="read")

    assert calls == [ToolCall("read", {"a": 1}, "1"), ToolCall("read", {}, "2")]
    _, contents, options = models.calls[1]
    assert contents[1].parts == answer.parts
    results = [part.function_response for part in contents[2].parts]
    assert [(item.id, item.response) for item in results] == [
        ("1", {"result": "결과 1"}),
        ("2", {"result": "결과 2"}),
    ]
    calling = options.tool_config.function_calling_config
    assert (calling.mode, calling.allowed_function_names) == ("ANY", ["read"])


def test_도구를_부르지_않은_응답은_빈_목록으로_알린다(config):
    for content in (None, types.Content(role="model", parts=[types.Part(text="답")])):
        gemini, _ = service(config, content=content)
        assert gemini.start_conversation("질문", [], TASK).request_calls() == []


def test_작업과_토큰을_기록하고_실패한_호출도_남긴다(config):
    gemini, _ = service(config)
    gemini.generate("질문", TASK)
    gemini.embed(["a"], TASK)

    failing, _ = service(config, error=RuntimeError("한도 초과"))
    with pytest.raises(GenerationError):
        failing.generate("질문", TASK)

    assert gemini._usage.records == [
        (TASK, config.llm_model, TokenUsage(input=100, cached=40, output=10), True),
        (TASK, config.embedding_model, TokenUsage(), True),
    ]
    assert failing._usage.records == [(TASK, config.llm_model, TokenUsage(), False)]


def test_답변을_쓰는_대로_받고_마지막_토큰_합계를_기록한다(config):
    gemini, models = service(config, text="가나다")
    stream = gemini.start_conversation("질문", [], TASK).stream(can_call=False)

    assert list(stream) == ["가", "나", "다"]
    assert stream.calls == []
    calling = models.calls[0][2].tool_config.function_calling_config
    assert calling.mode == "NONE"
    assert gemini._usage.records == [
        (TASK, config.llm_model, TokenUsage(input=100, output=3), True)
    ]


def test_스트리밍에서_부른_도구와_서명을_다음_호출에_돌려보낸다(config):
    parts = [
        types.Part(text="생각", thought=True),
        types.Part(function_call=types.FunctionCall(id="1", name="read")),
        types.Part(text="", thought_signature=b"signature"),
    ]
    gemini, models = service(config, content=types.Content(role="model", parts=parts))
    conversation = gemini.start_conversation("질문", [], TASK)
    stream = conversation.stream(can_call=True)

    assert list(stream) == []
    assert stream.calls == [ToolCall("read", {}, "1")]
    conversation.add_results([(stream.calls[0], "결과")])
    list(conversation.stream(can_call=True))
    assert models.calls[1][1][1].parts == parts


def test_스트리밍이_도중에_끊기면_실패로_알리고_기록한다(config):
    gemini, _ = service(config, text="가", error=RuntimeError("끊김"))

    with pytest.raises(GenerationError):
        list(gemini.start_conversation("질문", [], TASK).stream(can_call=True))
    assert gemini._usage.records == [
        (TASK, config.llm_model, TokenUsage(input=100, output=1), False)
    ]
