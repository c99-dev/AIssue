"""Gemini API 호출"""

import logging
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass

from google import genai
from google.genai import errors, types

from app.clients.gemini_conversation import Conversation, Tool
from app.core.config import Config
from app.core.exceptions import ConfigurationError, EmbeddingError, GenerationError
from app.usage.ai_task import AiTask
from app.usage.pricing import TokenUsage
from app.usage.usage_store import UsageStore

logger = logging.getLogger(__name__)

_RETRY_STATUS_CODES = [408, 429, 500, 502, 503, 504]


class GeminiClient:
    """텍스트 생성과 임베딩을 한 클라이언트로 처리한다. 재시도는 SDK에 맡긴다.

    모든 호출은 어떤 작업에서 불렀는지 받아 토큰과 비용을 기록한다.
    """

    def __init__(
        self, config: Config, usage: UsageStore, client: genai.Client | None = None
    ):
        # 처음 호출할 때 만들면 여러 thread가 동시에 만들 수 있다. 그때 버려진
        # 클라이언트가 정리되면서 아직 쓰고 있는 연결까지 닫힌다.
        if client is None and config.gemini_api_key:
            client = _create_client(config)
        self._config = config
        self._usage = usage
        self._client = client

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    def _get_client(self) -> genai.Client:
        if self._client is None:
            raise ConfigurationError("GEMINI_API_KEY가 설정되지 않았습니다.")
        return self._client

    def generate(
        self,
        prompt: str,
        task: AiTask,
        *,
        schema: dict | None = None,
        max_output_tokens: int = 4096,
    ) -> str:
        """텍스트를 생성한다. schema를 주면 그 구조의 JSON 문자열을 돌려준다.

        실패를 안내 문구로 바꿔 돌려주면 호출한 쪽이 정상 결과로 저장하므로
        항상 예외로 알린다.
        """
        config = types.GenerateContentConfig(max_output_tokens=max_output_tokens)
        if schema:
            config.response_mime_type = "application/json"
            config.response_json_schema = schema

        response = self.send(prompt, config, task)
        text = (response.text or "").strip()
        if not text:
            logger.warning("Gemini가 빈 응답을 돌려줬습니다.")
            raise GenerationError("AI가 빈 답변을 돌려줬습니다.")
        return text

    def start_conversation(
        self,
        prompt: str,
        tools: list[Tool],
        task: AiTask,
        *,
        max_output_tokens: int = 4096,
    ) -> Conversation:
        """모델이 도구를 부르며 여러 번 주고받는 대화를 시작한다."""
        return Conversation(
            _TaskBackend(self, task),
            prompt,
            tools,
            max_output_tokens=max_output_tokens,
            thinking_level=self._config.thinking_level,
        )

    def send(
        self,
        contents: str | list[types.Content],
        config: types.GenerateContentConfig,
        task: AiTask,
    ) -> types.GenerateContentResponse:
        models = self._get_client().models
        model = self._config.llm_model
        with self._measure(task, model) as measured:
            try:
                response = models.generate_content(
                    model=model, contents=contents, config=config
                )
            except Exception as error:
                _log_failure("텍스트 생성", error)
                raise GenerationError("AI 답변을 만들지 못했습니다.") from error
            measured.add(response)
            return response

    def stream(
        self,
        contents: list[types.Content],
        config: types.GenerateContentConfig,
        task: AiTask,
    ) -> Iterator[types.GenerateContentResponse]:
        """모델이 쓰는 대로 응답을 나눠 돌려준다."""
        models = self._get_client().models
        model = self._config.llm_model
        with self._measure(task, model) as measured:
            try:
                for chunk in models.generate_content_stream(
                    model=model, contents=contents, config=config
                ):
                    measured.add(chunk)
                    yield chunk
            except Exception as error:
                _log_failure("답변 스트리밍", error)
                raise GenerationError("AI 답변을 만들지 못했습니다.") from error

    @contextmanager
    def _measure(self, task: AiTask, model: str) -> Iterator["_Measured"]:
        """호출에 걸린 시간과 토큰을 기록한다. 실패하거나 도중에 멈춘 호출도 남긴다."""
        measured = _Measured()
        started = time.perf_counter()
        is_success = False
        try:
            yield measured
            is_success = True
        finally:
            self._usage.record(
                task,
                model,
                measured.tokens,
                seconds=time.perf_counter() - started,
                is_success=is_success,
            )

    def embed(
        self,
        texts: list[str],
        task: AiTask,
        task_type: str | None = None,
        *,
        attempts: int = 0,
    ) -> list[list[float]]:
        """텍스트마다 임베딩을 하나씩 만든다. attempts를 주면 기본 재시도 횟수를 바꾼다.

        gemini-embedding-2는 문자열 목록을 한 문서로 합쳐 임베딩 하나만 돌려준다.
        각 텍스트를 Content로 감싸야 따로 계산된다.
        """
        contents = [types.Content(parts=[types.Part(text=text)]) for text in texts]
        options = types.EmbedContentConfig(
            output_dimensionality=self._config.embedding_dimension,
            task_type=task_type,
            http_options=types.HttpOptions(
                retry_options=_retry_options(
                    attempts or self._config.gemini_max_attempts
                )
            ),
        )
        models = self._get_client().models
        model = self._config.embedding_model
        with self._measure(task, model) as measured:
            try:
                response = models.embed_content(
                    model=model, contents=contents, config=options
                )
            except Exception as error:
                _log_failure("임베딩", error)
                raise EmbeddingError("코드 임베딩을 만들지 못했습니다.") from error
            measured.add(response)

        vectors = [embedding.values for embedding in response.embeddings or []]
        if len(vectors) != len(texts):
            raise EmbeddingError(
                f"임베딩 개수가 맞지 않습니다. (요청 {len(texts)}, 응답 {len(vectors)})"
            )
        return vectors


@dataclass(frozen=True)
class _TaskBackend:
    """대화에서 부른 호출을 모두 같은 작업으로 기록한다."""

    gemini: GeminiClient
    task: AiTask

    def send(self, contents, config):
        return self.gemini.send(contents, config, self.task)

    def stream(self, contents, config):
        return self.gemini.stream(contents, config, self.task)


class _Measured:
    """응답에 적힌 토큰 수. 스트리밍은 응답마다 그때까지의 합계를 알려 준다."""

    tokens = TokenUsage()

    def add(self, response) -> None:
        metadata = response.usage_metadata
        if metadata is None:
            return

        def count(name: str) -> int:
            return getattr(metadata, name, None) or 0

        self.tokens = TokenUsage(
            input=count("prompt_token_count"),
            cached=count("cached_content_token_count"),
            output=count("candidates_token_count") + count("thoughts_token_count"),
        )


def _create_client(config: Config) -> genai.Client:
    return genai.Client(
        api_key=config.gemini_api_key,
        http_options=types.HttpOptions(
            timeout=config.gemini_timeout_seconds * 1000,
            retry_options=_retry_options(config.gemini_max_attempts),
        ),
    )


def _retry_options(attempts: int) -> types.HttpRetryOptions:
    # 2, 4, 8, 16, 30, 30초를 기다린다.
    return types.HttpRetryOptions(
        attempts=attempts,
        initial_delay=2,
        max_delay=30,
        http_status_codes=_RETRY_STATUS_CODES,
    )


def _log_failure(task: str, error: Exception) -> None:
    # 요청 내용이나 키가 로그에 남지 않게 종류와 상태 코드만 기록한다.
    code = error.code if isinstance(error, errors.APIError) else "-"
    logger.warning("Gemini %s 실패: %s (%s)", task, type(error).__name__, code)
