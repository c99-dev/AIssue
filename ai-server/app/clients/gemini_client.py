"""Gemini API 호출"""

import logging

from google import genai
from google.genai import errors, types

from app.clients.gemini_conversation import Conversation, Tool
from app.core.config import Config
from app.core.exceptions import ConfigurationError, EmbeddingError, GenerationError

logger = logging.getLogger(__name__)

_RETRY_STATUS_CODES = [408, 429, 500, 502, 503, 504]


class GeminiClient:
    """텍스트 생성과 임베딩을 한 클라이언트로 처리한다. 재시도는 SDK에 맡긴다."""

    def __init__(self, config: Config, client: genai.Client | None = None):
        # 처음 호출할 때 만들면 여러 thread가 동시에 만들 수 있다. 그때 버려진
        # 클라이언트가 정리되면서 아직 쓰고 있는 연결까지 닫힌다.
        if client is None and config.gemini_api_key:
            client = _create_client(config)
        self._config = config
        self._client = client

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    def _get_client(self) -> genai.Client:
        if self._client is None:
            raise ConfigurationError("GEMINI_API_KEY가 설정되지 않았습니다.")
        return self._client

    def generate(
        self, prompt: str, *, schema: dict | None = None, max_output_tokens: int = 4096
    ) -> str:
        """텍스트를 생성한다. schema를 주면 그 구조의 JSON 문자열을 돌려준다.

        실패를 안내 문구로 바꿔 돌려주면 호출한 쪽이 정상 결과로 저장하므로
        항상 예외로 알린다.
        """
        config = types.GenerateContentConfig(max_output_tokens=max_output_tokens)
        if schema:
            config.response_mime_type = "application/json"
            config.response_json_schema = schema

        response = self._generate(prompt, config)
        text = (response.text or "").strip()
        if not text:
            logger.warning("Gemini가 빈 응답을 돌려줬습니다.")
            raise GenerationError("AI가 빈 답변을 돌려줬습니다.")
        return text

    def start_conversation(
        self, prompt: str, tools: list[Tool], *, max_output_tokens: int = 4096
    ) -> Conversation:
        """모델이 도구를 부르며 여러 번 주고받는 대화를 시작한다."""
        return Conversation(
            self._generate,
            prompt,
            tools,
            max_output_tokens=max_output_tokens,
            thinking_level=self._config.thinking_level,
        )

    def _generate(
        self,
        contents: str | list[types.Content],
        config: types.GenerateContentConfig,
    ) -> types.GenerateContentResponse:
        try:
            return self._get_client().models.generate_content(
                model=self._config.llm_model, contents=contents, config=config
            )
        except ConfigurationError:
            raise
        except Exception as error:
            _log_failure("텍스트 생성", error)
            raise GenerationError("AI 답변을 만들지 못했습니다.") from error

    def embed(
        self, texts: list[str], task_type: str | None = None, *, attempts: int = 0
    ) -> list[list[float]]:
        """텍스트마다 임베딩을 하나씩 만든다. attempts를 주면 기본 재시도 횟수를 바꾼다.

        gemini-embedding-2는 문자열 목록을 한 문서로 합쳐 임베딩 하나만 돌려준다.
        각 텍스트를 Content로 감싸야 따로 계산된다.
        """
        contents = [types.Content(parts=[types.Part(text=text)]) for text in texts]
        try:
            response = self._get_client().models.embed_content(
                model=self._config.embedding_model,
                contents=contents,
                config=types.EmbedContentConfig(
                    output_dimensionality=self._config.embedding_dimension,
                    task_type=task_type,
                    http_options=types.HttpOptions(
                        retry_options=_retry_options(
                            attempts or self._config.gemini_max_attempts
                        )
                    ),
                ),
            )
        except ConfigurationError:
            raise
        except Exception as error:
            _log_failure("임베딩", error)
            raise EmbeddingError("코드 임베딩을 만들지 못했습니다.") from error

        vectors = [embedding.values for embedding in response.embeddings or []]
        if len(vectors) != len(texts):
            raise EmbeddingError(
                f"임베딩 개수가 맞지 않습니다. (요청 {len(texts)}, 응답 {len(vectors)})"
            )
        return vectors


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
