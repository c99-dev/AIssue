"""이슈와 관련된 코드를 찾고 해결 방향을 제안한다"""

import json
import logging
import time

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Tool
from app.core.exceptions import GenerationError
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.generation.code_tools import SEARCH_RESULTS, CodeTools
from app.search.code_index import CodeIndex
from app.search.search_service import SearchService
from app.usage.ai_task import AiTask, Feature

logger = logging.getLogger(__name__)

MAX_ISSUE_CHARS = 12_000
# 모델을 부르는 횟수. 앞에서 살펴본 내용을 매번 다시 보내므로 늘릴수록 비용이 빠르게 는다.
MAX_TURNS = 5
# 이 시간이 지나면 더 살펴보지 않고 결론을 내게 한다. Express는 180초까지 기다린다.
MAX_EXPLORE_SECONDS = 90
MAX_FILES = 5
MAX_SNIPPETS = 4
MAX_SNIPPET_LINES = 80

_QUERY_SCHEMA = {
    "type": "object",
    "properties": {"query": {"type": "string"}},
    "required": ["query"],
}
_LOCATION = {
    "path": {"type": "string"},
    "start_line": {"type": "integer"},
    "end_line": {"type": "integer"},
}
SUBMIT_ANALYSIS = Tool(
    "submit_analysis",
    "살펴본 결과를 제출하고 분석을 끝낸다.",
    {
        "type": "object",
        "properties": {
            "summary": {
                "type": "string",
                "description": "어떤 상황에서 무엇이 기대와 다른지 한국어 2~3문장",
            },
            "files": {
                "type": "array",
                "description": f"이슈를 고칠 때 바꾸거나 읽어야 하는 파일. 중요한 순서로 {MAX_FILES}개까지",
                "items": {
                    "type": "object",
                    "properties": {
                        "path": {"type": "string"},
                        "reason": {
                            "type": "string",
                            "description": "이 파일을 봐야 하는 이유. 한국어 한 문장",
                        },
                    },
                    "required": ["path", "reason"],
                },
            },
            "snippets": {
                "type": "array",
                "description": f"files 안에서 꼭 봐야 하는 부분. {MAX_SNIPPETS}개까지, 필요한 줄만 짧게",
                "items": {
                    "type": "object",
                    "properties": {
                        **_LOCATION,
                        "explanation": {
                            "type": "string",
                            "description": "이 코드가 이슈와 어떻게 이어지는지. 한국어 한두 문장",
                        },
                    },
                    "required": [*_LOCATION, "explanation"],
                },
            },
            "solution": {
                "type": "string",
                "description": "원인, 수정 방법(diff 포함), 확인할 점을 적은 한국어 마크다운",
            },
        },
        "required": ["summary", "files", "snippets", "solution"],
    },
)


class IssueAnalyzer:
    def __init__(
        self, gemini: GeminiClient, search: SearchService, *, max_turns: int = MAX_TURNS
    ):
        self._gemini = gemini
        self._search = search
        self._max_turns = max_turns

    def analyze(self, repository: RepositoryRef, title: str, body: str) -> dict:
        """검색 결과에서 시작해 모델이 필요한 코드를 더 찾아 읽고 결론을 내게 한다."""
        index = self._search.open(repository)
        body = body[:MAX_ISSUE_CHARS]
        task = AiTask(Feature.ISSUE_ANALYSIS, repository)
        tools = CodeTools(self._search, index, task)

        query = search_query(self._gemini, title, body, task)
        hits = self._search.search(
            index,
            query,
            task,
            keywords=f"{title}\n{body}\n{query}",
            top_k=SEARCH_RESULTS,
        )
        tools.steps.append({"type": "search", "target": query})
        prompt = prompts.issue_analysis(title, body, tools.overview(), tools.show(hits))

        analysis = self._explore(prompt, tools, task)
        logger.info(
            "%s: 이슈 분석을 마쳤습니다. (살펴본 횟수 %d)",
            repository.key,
            len(tools.steps),
        )
        return {
            "summary": analysis["summary"],
            "related_files": _related_files(repository, index, analysis["files"]),
            "code_snippets": _snippets(repository, index, analysis["snippets"]),
            "solution": analysis["solution"],
            "steps": tools.steps,
            "commit_sha": index.commit,
        }

    def _explore(self, prompt: str, tools: CodeTools, task: AiTask) -> dict:
        conversation = self._gemini.start_conversation(
            prompt,
            [*tools.declarations, SUBMIT_ANALYSIS],
            task,
            max_output_tokens=8192,
        )
        deadline = time.monotonic() + MAX_EXPLORE_SECONDS
        for turn in range(1, self._max_turns + 1):
            # 마지막에는 제출만 할 수 있게 해 반드시 끝나게 한다.
            is_last = turn == self._max_turns or time.monotonic() > deadline
            calls = conversation.request_calls(
                only=SUBMIT_ANALYSIS.name if is_last else None
            )
            for call in calls:
                if call.name == SUBMIT_ANALYSIS.name:
                    return _validate(call.arguments)
            if is_last or not calls:
                break
            conversation.add_results([(call, tools.run(call)) for call in calls])
        raise GenerationError("AI가 분석 결과를 제출하지 않았습니다.")


def search_query(gemini: GeminiClient, title: str, body: str, task: AiTask) -> str:
    """이슈에서 코드 검색에 쓸 문장을 만든다."""
    text = gemini.generate(
        prompts.issue_search_query(title, body),
        task,
        schema=_QUERY_SCHEMA,
        max_output_tokens=512,
    )
    try:
        query = json.loads(text)["query"]
    except (ValueError, KeyError, TypeError) as error:
        raise GenerationError("AI 답변 형식이 올바르지 않습니다.") from error
    return str(query).strip() or title


def _validate(analysis: dict) -> dict:
    """설명이 비었으면 실패로 본다. 목록은 형식에 맞는 항목만 남긴다."""
    for name in ("summary", "solution"):
        if not isinstance(analysis.get(name), str) or not analysis[name].strip():
            raise GenerationError("AI 답변에 필요한 항목이 없습니다.")
    for name in ("files", "snippets"):
        items = analysis.get(name)
        analysis[name] = [
            item
            for item in (items if isinstance(items, list) else [])
            if isinstance(item, dict) and isinstance(item.get("path"), str)
        ]
    return analysis


def _related_files(
    repository: RepositoryRef, index: CodeIndex, files: list[dict]
) -> list[dict]:
    """모델이 고른 파일 중 저장소에 실제로 있는 것만 돌려준다."""
    found = {
        item["path"]: {
            "path": item["path"],
            "reason": str(item.get("reason") or ""),
            "github_url": repository.file_url(index.commit, item["path"]),
        }
        for item in files
        if index.lines_of(item["path"]) is not None
    }
    return list(found.values())[:MAX_FILES]


def _snippets(
    repository: RepositoryRef, index: CodeIndex, snippets: list[dict]
) -> list[dict]:
    """모델은 위치만 고르고 코드는 저장소의 원본에서 가져온다."""
    found = []
    for item in snippets:
        lines = index.lines_of(item["path"])
        try:
            start, end = int(item["start_line"]), int(item["end_line"])
        except (KeyError, TypeError, ValueError):
            continue
        if lines is None or not 1 <= start <= min(end, len(lines)):
            continue
        end = min(end, start + MAX_SNIPPET_LINES - 1, len(lines))
        found.append(
            {
                "path": item["path"],
                "start_line": start,
                "end_line": end,
                "code": "\n".join(lines[start - 1 : end]),
                "explanation": str(item.get("explanation") or ""),
                "github_url": repository.file_url(
                    index.commit, item["path"], start, end
                ),
            }
        )
    return found[:MAX_SNIPPETS]
