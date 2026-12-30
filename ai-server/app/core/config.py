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

    gemini_api_key: str = field(default="", repr=False)
    llm_model: str = "gemini-3.5-flash-lite"
    # 도구를 쓰며 여러 번 생각하는 작업의 추론 수준. 추론도 출력 요금을 낸다.
    thinking_level: str = "low"
    # 수정안을 점검할 때의 추론 수준. 낮으면 고친 코드를 따라가지 않고 결과를 짐작한다.
    review_thinking_level: str = "high"
    embedding_model: str = "gemini-embedding-2"
    embedding_dimension: int = 768
    gemini_timeout_seconds: int = 60
    gemini_max_attempts: int = 4

    data_dir: Path = BASE_DIR / "data"

    # 분석할 수 있는 코드의 크기. 저장소를 준비하는 시간과 메모리를 막는다.
    max_source_mb: int = 30
    max_file_kb: int = 300
    git_timeout_seconds: int = 120
    chunk_size: int = 2000
    # 메모리와 파일에 남겨 둘 커밋의 수
    snapshot_memory_limit: int = 4
    snapshot_file_limit: int = 50

    # 낱말로 추린 뒤 임베딩할 조각의 수. 검색 비용을 정한다.
    search_candidates: int = 50
    # 저장해 둘 임베딩의 수. 하나에 약 3KB다.
    vector_limit: int = 50_000

    enable_api_docs: bool = False
    log_level: str = "INFO"

    @classmethod
    def from_env(cls) -> "Config":
        return cls(
            internal_api_token=_env("INTERNAL_API_TOKEN"),
            gemini_api_key=_env("GEMINI_API_KEY"),
            llm_model=_env("GEMINI_LLM_MODEL", cls.llm_model),
            thinking_level=_env("GEMINI_THINKING_LEVEL", cls.thinking_level),
            review_thinking_level=_env(
                "GEMINI_REVIEW_THINKING_LEVEL", cls.review_thinking_level
            ),
            embedding_model=_env("GEMINI_EMBEDDING_MODEL", cls.embedding_model),
            embedding_dimension=_env_int(
                "GEMINI_EMBEDDING_DIMENSION", cls.embedding_dimension
            ),
            data_dir=Path(_env("DATA_DIR") or cls.data_dir),
            max_source_mb=_env_int("MAX_SOURCE_MB", cls.max_source_mb),
            search_candidates=_env_int("SEARCH_CANDIDATES", cls.search_candidates),
            enable_api_docs=_env_bool("ENABLE_API_DOCS"),
            log_level=_env("LOG_LEVEL", cls.log_level).upper(),
        )
