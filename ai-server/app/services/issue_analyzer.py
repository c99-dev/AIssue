"""이슈와 관련된 코드를 찾고 해결 방향을 제안한다"""

import json
import logging

from app.core.exceptions import GenerationError
from app.core.prompts import prompts
from app.core.repository import RepositoryRef
from app.services.faiss_service import SearchHit
from app.services.gemini_service import GeminiService
from app.services.search_service import SearchService

logger = logging.getLogger(__name__)

MAX_ISSUE_CHARS = 12_000
CONTEXT_CHUNKS = 6
RELATED_FILES = 5
SNIPPETS = 3

_QUERY_SCHEMA = {
    "type": "object",
    "properties": {"query": {"type": "string"}},
    "required": ["query"],
}
_ANALYSIS_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string"},
        "snippetNotes": {"type": "array", "items": {"type": "string"}},
        "solution": {"type": "string"},
    },
    "required": ["summary", "snippetNotes", "solution"],
}


class IssueAnalyzer:
    def __init__(self, gemini: GeminiService, search: SearchService):
        self._gemini = gemini
        self._search = search

    def analyze(self, repository: RepositoryRef, title: str, body: str) -> dict:
        """검색 질의 생성과 분석, 두 번의 생성 호출로 결과를 만든다."""
        index = self._search.open(repository)
        body = body[:MAX_ISSUE_CHARS]

        query = search_query(self._gemini, title, body)
        hits = self._search.search(index, query, keywords=f"{title}\n{body}\n{query}")
        analysis = _parse_json(
            self._gemini.generate(
                prompts.issue_analysis(title, body, hits[:CONTEXT_CHUNKS]),
                schema=_ANALYSIS_SCHEMA,
                max_output_tokens=8192,
            ),
            _ANALYSIS_SCHEMA["required"],
        )

        notes = analysis["snippetNotes"]
        return {
            "summary": analysis["summary"],
            "relatedFiles": _related_files(repository, index.commit, hits),
            "codeSnippets": [
                {
                    "file": hit.chunk.path,
                    "startLine": hit.chunk.start_line,
                    "endLine": hit.chunk.end_line,
                    "code": hit.chunk.content,
                    "relevance": _percent(hit),
                    "explanation": notes[order] if order < len(notes) else "",
                    "githubUrl": _chunk_url(repository, index.commit, hit),
                }
                for order, hit in enumerate(hits[:SNIPPETS])
            ],
            "solutionSuggestion": analysis["solution"],
            "commitSha": index.commit,
        }


def search_query(gemini: GeminiService, title: str, body: str) -> str:
    """이슈에서 코드 검색에 쓸 문장을 만든다."""
    result = _parse_json(
        gemini.generate(
            prompts.issue_search_query(title, body),
            schema=_QUERY_SCHEMA,
            max_output_tokens=512,
        ),
        _QUERY_SCHEMA["required"],
    )
    return result["query"].strip() or title


def _related_files(
    repository: RepositoryRef, commit: str, hits: list[SearchHit]
) -> list[dict]:
    """파일마다 가장 위에 나온 조각을 대표로 쓴다."""
    files: dict[str, dict] = {}
    for hit in hits:
        files.setdefault(
            hit.chunk.path,
            {
                "path": hit.chunk.path,
                "relevance": _percent(hit),
                "githubUrl": _chunk_url(repository, commit, hit),
            },
        )
    return list(files.values())[:RELATED_FILES]


def _chunk_url(repository: RepositoryRef, commit: str, hit: SearchHit) -> str:
    """기본 브랜치가 바뀌어도 같은 줄을 가리키도록 분석한 커밋으로 연결한다."""
    chunk = hit.chunk
    return repository.file_url(commit, chunk.path, chunk.start_line, chunk.end_line)


def _percent(hit: SearchHit) -> float:
    return round(max(hit.similarity, 0.0) * 100, 1)


def _parse_json(text: str, required: list[str]) -> dict:
    try:
        value = json.loads(text)
    except ValueError as error:
        raise GenerationError("AI 답변 형식이 올바르지 않습니다.") from error
    if not isinstance(value, dict) or any(name not in value for name in required):
        raise GenerationError("AI 답변에 필요한 항목이 없습니다.")
    return value
