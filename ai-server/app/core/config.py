"""환경 변수로 읽는 애플리케이션 설정"""

import os
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def _env_int(name: str, default: int) -> int:
    value = _env(name)
    return int(value) if value else default


def _env_bool(name: str, default: bool = False) -> bool:
    value = _env(name)
    return value.lower() in ("1", "true", "yes", "on") if value else default


@dataclass(frozen=True)
class Config:
    # 서버 사이 인증. Express와 같은 값을 써야 한다.
    internal_api_token: str = field(default="", repr=False)
    # 분석이 끝나면 결과를 알릴 Express 주소. 요청 본문으로는 받지 않는다.
    callback_url: str = "http://localhost:3001/internal/analysis-complete"

    gemini_api_key: str = field(default="", repr=False)
    llm_model: str = "gemini-3.5-flash-lite"
    # 도구를 쓰며 여러 번 생각하는 작업의 추론 수준. 추론도 출력 요금을 낸다.
    thinking_level: str = "low"
    embedding_model: str = "gemini-embedding-2"
    embedding_dimension: int = 768
    gemini_timeout_seconds: int = 60
    gemini_max_attempts: int = 4
    # Gemini의 호출 한도는 1분 단위라 인덱싱은 1분 넘게 기다렸다가 이어서 한다.
    embedding_max_attempts: int = 7

    github_token: str = field(default="", repr=False)

    data_dir: Path = BASE_DIR / "data"

    # 인덱싱 범위와 비용 상한
    chunk_size: int = 2000
    embedding_batch_size: int = 50
    embedding_workers: int = 2
    max_source_mb: int = 10
    # 이력까지 합한 크기다. 최신 커밋만 내려받아 실제로 받는 양은 훨씬 적다.
    max_clone_mb: int = 2000
    max_file_kb: int = 300
    max_chunks: int = 6000
    clone_timeout_seconds: int = 120
    indexing_workers: int = 1
    max_job_attempts: int = 3

    search_top_k: int = 10
    # hybrid: 벡터 + 키워드 검색, vector: 벡터 검색만
    search_mode: str = "hybrid"
    loaded_index_limit: int = 8

    enable_api_docs: bool = False
    log_level: str = "INFO"

    @classmethod
    def from_env(cls) -> "Config":
        return cls(
            internal_api_token=_env("INTERNAL_API_TOKEN"),
            callback_url=_env("ANALYSIS_CALLBACK_URL", cls.callback_url),
            gemini_api_key=_env("GEMINI_API_KEY"),
            llm_model=_env("GEMINI_LLM_MODEL", cls.llm_model),
            thinking_level=_env("GEMINI_THINKING_LEVEL", cls.thinking_level),
            embedding_model=_env("GEMINI_EMBEDDING_MODEL", cls.embedding_model),
            embedding_dimension=_env_int(
                "GEMINI_EMBEDDING_DIMENSION", cls.embedding_dimension
            ),
            github_token=_env("GITHUB_TOKEN"),
            data_dir=Path(_env("DATA_DIR") or cls.data_dir),
            max_source_mb=_env_int("MAX_SOURCE_MB", cls.max_source_mb),
            max_chunks=_env_int("MAX_CHUNKS", cls.max_chunks),
            search_mode=_env("SEARCH_MODE", cls.search_mode),
            enable_api_docs=_env_bool("ENABLE_API_DOCS"),
            log_level=_env("LOG_LEVEL", cls.log_level).upper(),
        )
