"""AI를 부르는 작업 하나. 여러 번 부른 호출을 작업별로 묶는 데 쓴다."""

import uuid
from dataclasses import dataclass, field
from enum import StrEnum

from app.core.repository import RepositoryRef


class Feature(StrEnum):
    INDEXING = "indexing"
    README_SUMMARY = "readme_summary"
    TRANSLATION = "translation"
    ISSUE_ANALYSIS = "issue_analysis"
    CHAT = "chat"
    CODE_SEARCH = "code_search"


@dataclass(frozen=True)
class AiTask:
    feature: Feature
    repository: RepositoryRef | None = None
    id: str = field(default_factory=lambda: uuid.uuid4().hex)
