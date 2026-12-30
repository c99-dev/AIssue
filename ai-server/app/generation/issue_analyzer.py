"""이슈와 관련된 코드를 찾고 어떻게 고칠지 안내한다"""

import json
import logging
import time
from collections.abc import Iterator
from dataclasses import asdict

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Conversation, Tool, ToolCall
from app.core.exceptions import GenerationError
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.generation.code_changes import (
    CHANGES_SCHEMA,
    FIX_CHANGES,
    ChangeError,
    apply_changes,
)
from app.generation.code_tools import SEARCH_RESULTS, CodeTools
from app.generation.issue import Issue
from app.search.code_search import CodeSearch
from app.source.code_chunk import CodeChunk
from app.source.code_snapshot import CodeSnapshot
from app.source.snapshot_store import SnapshotStore
from app.usage.ai_task import AiTask, Feature

logger = logging.getLogger(__name__)

# 모델을 부르는 횟수. 앞에서 살펴본 내용을 매번 다시 보내므로 늘릴수록 비용이 빠르게 는다.
MAX_TURNS = 5
# 수정안 없이 제출했을 때 고칠 코드를 읽고 수정안을 내는 데 더 쓰는 횟수
MAX_CHANGE_TURNS = 3
# 적용하지 못한 수정을 고쳐 다시 낼 수 있는 횟수
MAX_FIXES = 2
# 이 시간이 지나면 더 살펴보지 않고 결론을 내게 한다.
MAX_EXPLORE_SECONDS = 90
MAX_FILES = 5
MAX_TESTS = 3
MAX_SNIPPETS = 4
MAX_SNIPPET_LINES = 80

_ASK_CHANGES = (
    "changes가 비어 있습니다. 해결 방향에 적은 대로 고칠 코드를 read_file로 읽고, 원인을 고치는 "
    "가장 작은 수정을 fix_changes로 내세요. 고치는 방법이 여럿이면 영향이 가장 적은 것을 "
    "고르세요. 코드가 원인이 아니거나 관리자가 방향을 먼저 정해야 하는 이슈일 때만 빈 배열로 내세요."
)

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
_TEXTS = {
    "summary": "어떤 상황에서 무엇이 기대와 다른지 한국어 2~3문장",
    "discussion": "댓글에서 정해진 방향, 관리자의 의견, 이미 맡았거나 고친 코드를 올린 사람. 한국어 1~3문장. 없으면 빈 문자열",
    "cause": "코드에서 확인한 원인. 함수와 파일을 짚어 설명하는 한국어 마크다운",
    "approach": "어디를 어떻게 바꿔야 하는지와 그 이유, 함께 살펴야 할 영향. 한국어 마크다운",
    "verification": "문제를 재현하고 고친 결과를 확인하는 방법. 재현 코드가 있으면 넣는 한국어 마크다운",
}


def _paths_schema(description: str) -> dict:
    return {
        "type": "array",
        "description": description,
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
    }


def _submit_tool(allow_changes: bool, has_comments: bool) -> Tool:
    properties = {
        **{
            name: {"type": "string", "description": description}
            for name, description in _TEXTS.items()
            # 댓글이 없는데 물으면 이슈 본문을 댓글처럼 옮겨 적는다.
            if name != "discussion" or has_comments
        },
        "files": _paths_schema(
            f"고치거나 꼭 읽어야 하는 파일. 중요한 순서로 {MAX_FILES}개까지"
        ),
        "tests": _paths_schema(
            f"고친 뒤 돌려 보거나 함께 고칠 테스트 파일. {MAX_TESTS}개까지"
        ),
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
        **({"changes": CHANGES_SCHEMA} if allow_changes else {}),
    }
    return Tool(
        "submit_analysis",
        "살펴본 결과를 제출하고 분석을 끝낸다.",
        {"type": "object", "properties": properties, "required": list(properties)},
    )


class IssueAnalyzer:
    def __init__(
        self,
        gemini: GeminiClient,
        snapshots: SnapshotStore,
        search: CodeSearch,
    ):
        self._gemini = gemini
        self._snapshots = snapshots
        self._search = search

    def analyze(
        self, repository: RepositoryRef, issue: Issue, *, allow_changes: bool
    ) -> Iterator[dict]:
        """분석하는 과정을 이벤트로 돌려준다.

        - progress: 코드를 내려받는 중이다. 처음 보는 커밋일 때만 보낸다
        - step: 코드를 찾거나 읽거나, 수정안을 원본에 적용해 확인했다
        - done: 분석 결과
        """
        commit = self._snapshots.latest_commit(repository)
        if not self._snapshots.has(repository, commit):
            yield {"type": "progress", "stage": "download"}
        snapshot = self._snapshots.open(repository, commit)
        yield from self.analyze_snapshot(snapshot, issue, allow_changes=allow_changes)

    def analyze_snapshot(
        self, snapshot: CodeSnapshot, issue: Issue, *, allow_changes: bool
    ) -> Iterator[dict]:
        """검색 결과에서 시작해 모델이 필요한 코드를 더 찾아 읽고 결론을 내게 한다."""
        task = AiTask(Feature.ISSUE_ANALYSIS, snapshot.repository)
        tools = CodeTools(self._search, snapshot, task)
        query = search_query(self._gemini, issue, task)
        tools.steps.append({"type": "search", "target": query})
        yield {"type": "step", "step": tools.steps[-1]}
        found = find_code(self._search, snapshot, issue, query, task)

        submit = _submit_tool(allow_changes, bool(issue.comments))
        conversation = self._gemini.start_conversation(
            prompts.issue_analysis(
                issue, tools.overview(), tools.show(found), allow_changes=allow_changes
            ),
            [*tools.declarations, submit, *([FIX_CHANGES] if allow_changes else [])],
            task,
            max_output_tokens=8192,
        )
        calls, submitted = yield from self._explore(
            conversation, tools, submit, MAX_TURNS
        )
        analysis = _read_analysis(snapshot, submitted.arguments)
        changes = {"changes": [], "change_status": "not_allowed"}
        if allow_changes:
            if not submitted.arguments.get("changes"):
                conversation.add_results([(call, _ASK_CHANGES) for call in calls])
                calls, submitted = yield from self._explore(
                    conversation, tools, FIX_CHANGES, MAX_CHANGE_TURNS
                )
            changes = yield from _check_changes(
                conversation, tools, snapshot, calls, submitted
            )

        logger.info(
            "%s: 이슈 분석을 마쳤습니다. (살펴본 횟수 %d, 수정안 %s)",
            snapshot.repository.key,
            len(tools.steps),
            changes["change_status"],
        )
        yield {
            "type": "done",
            "analysis": {
                **analysis,
                **changes,
                "steps": tools.steps,
                "commit_sha": snapshot.commit,
            },
        }

    def _explore(
        self,
        conversation: Conversation,
        tools: CodeTools,
        submit: Tool,
        max_turns: int,
    ) -> Iterator[dict]:
        """결과를 제출할 때까지 도구를 실행한다. 마지막에 부른 도구들과 제출을 돌려준다."""
        exploring = [*(tool.name for tool in tools.declarations), submit.name]
        deadline = time.monotonic() + MAX_EXPLORE_SECONDS
        for turn in range(1, max_turns + 1):
            # 마지막에는 제출만 할 수 있게 해 반드시 끝나게 한다.
            is_last = turn == max_turns or time.monotonic() > deadline
            calls = conversation.request_calls([submit.name] if is_last else exploring)
            if submitted := next((c for c in calls if c.name == submit.name), None):
                return calls, submitted
            if is_last or not calls:
                break
            results = []
            for call in calls:
                known = len(tools.steps)
                results.append((call, tools.run(call)))
                for step in tools.steps[known:]:
                    yield {"type": "step", "step": step}
            conversation.add_results(results)
        raise GenerationError("AI가 분석 결과를 제출하지 않았습니다.")


def _check_changes(
    conversation: Conversation,
    tools: CodeTools,
    snapshot: CodeSnapshot,
    calls: list[ToolCall],
    submitted: ToolCall,
) -> Iterator[dict]:
    """수정안을 원본에 적용해 본다. 실패하면 이유를 알려 주고 다시 내게 한다.

    끝내 적용하지 못한 수정안은 보여 주지 않는다. 설명은 그대로 쓸 수 있다.
    """
    for attempt in range(MAX_FIXES + 1):
        changes = submitted.arguments.get("changes")
        if not changes:
            return {"changes": [], "change_status": "none"}
        try:
            applied = apply_changes(snapshot, changes)
        except ChangeError as error:
            logger.info("%s: 수정안 적용 실패. %s", snapshot.repository.key, error)
            if attempt == MAX_FIXES:
                break
            # 함께 부른 도구가 있으면 그 호출에도 모두 답해야 대화를 이어 갈 수 있다.
            conversation.add_results([(call, str(error)) for call in calls])
            calls = conversation.request_calls([FIX_CHANGES.name])
            if not calls:
                break
            submitted = calls[0]
            continue
        step = {"type": "check", "target": ", ".join(item.path for item in applied)}
        tools.steps.append(step)
        yield {"type": "step", "step": step}
        return {
            "changes": [asdict(item) for item in applied],
            "change_status": "applied",
        }
    return {"changes": [], "change_status": "failed"}


def search_query(gemini: GeminiClient, issue: Issue, task: AiTask) -> str:
    """이슈에서 코드 검색에 쓸 문장을 만든다."""
    text = gemini.generate(
        prompts.issue_search_query(issue),
        task,
        schema=_QUERY_SCHEMA,
        max_output_tokens=512,
    )
    try:
        query = json.loads(text)["query"]
    except (ValueError, KeyError, TypeError) as error:
        raise GenerationError("AI 답변 형식이 올바르지 않습니다.") from error
    return str(query).strip() or issue.title


def find_code(
    search: CodeSearch, snapshot: CodeSnapshot, issue: Issue, query: str, task: AiTask
) -> list[CodeChunk]:
    """이슈와 관련된 코드를 찾는다.

    본문에는 관계없는 로그나 환경 정보가 섞이므로 제목의 낱말을 더 중요하게 본다.
    """
    return search.search(
        snapshot,
        query,
        task,
        keywords=f"{issue.short_body}\n{query}",
        emphasis=issue.title,
        top_k=SEARCH_RESULTS,
    )


def _read_analysis(snapshot: CodeSnapshot, arguments: dict) -> dict:
    """설명이 비었으면 실패로 본다. 목록은 저장소에 실제로 있는 항목만 남긴다."""
    texts = {name: str(arguments.get(name) or "").strip() for name in _TEXTS}
    if not all(texts[name] for name in ("summary", "cause", "approach")):
        raise GenerationError("AI 답변에 필요한 항목이 없습니다.")
    return {
        **texts,
        "files": _files(snapshot, arguments.get("files"))[:MAX_FILES],
        "tests": _files(snapshot, arguments.get("tests"))[:MAX_TESTS],
        "snippets": _snippets(snapshot, arguments.get("snippets"))[:MAX_SNIPPETS],
    }


def _items(value: object) -> list[dict]:
    return [
        item
        for item in (value if isinstance(value, list) else [])
        if isinstance(item, dict) and isinstance(item.get("path"), str)
    ]


def _files(snapshot: CodeSnapshot, value: object) -> list[dict]:
    found = {
        item["path"]: {
            "path": item["path"],
            "reason": str(item.get("reason") or ""),
            "github_url": snapshot.url_of(item["path"]),
        }
        for item in _items(value)
        if snapshot.text_of(item["path"]) is not None
    }
    return list(found.values())


def _snippets(snapshot: CodeSnapshot, value: object) -> list[dict]:
    """모델은 위치만 고르고 코드는 저장소의 원본에서 가져온다."""
    found = []
    for item in _items(value):
        lines = snapshot.lines_of(item["path"])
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
                "github_url": snapshot.url_of(item["path"], start, end),
            }
        )
    return found
