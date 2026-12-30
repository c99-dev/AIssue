"""이슈를 분석한 코드와 문서를 근거로 질문에 답한다"""

import json
import re
import time
from collections.abc import Iterator
from pathlib import PurePosixPath

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Conversation
from app.core.exceptions import GenerationError
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.generation.code_tools import CodeTools
from app.generation.issue import Issue
from app.search.code_search import CodeSearch
from app.source.code_snapshot import CodeSnapshot
from app.source.snapshot_store import SnapshotStore
from app.source.syntax import GRAMMARS
from app.usage.ai_task import AiTask, Feature

# 모델을 부르는 횟수와 더 찾아볼 수 있는 시간
MAX_TURNS = 4
MAX_EXPLORE_SECONDS = 60
HISTORY_MESSAGES = 4
HISTORY_CHARS = 1_000
MAX_ANALYSIS_CHARS = 12_000
RELATED_FILES = 2

# 답변에 적은 근거. (src/app.py, src/app.py:10, src/app.py:10-20)
# 뒤에 붙은 조사를 경로로 읽지 않도록 영문자만 찾는다.
_CITATION = re.compile(r"([\w@+.\-/]*\w)(?::L?(\d+)(?:\s*[-–]\s*L?(\d+))?)?", re.ASCII)


class ChatService:
    def __init__(
        self, gemini: GeminiClient, snapshots: SnapshotStore, search: CodeSearch
    ):
        self._gemini = gemini
        self._snapshots = snapshots
        self._search = search

    def answer(
        self,
        repository: RepositoryRef,
        commit: str,
        messages: list[dict],
        *,
        issue: Issue,
        analysis: dict,
        allow_changes: bool,
    ) -> Iterator[dict]:
        """답변을 만드는 과정을 이벤트로 돌려준다.

        messages의 마지막 항목이 질문이고 앞의 항목은 이전 대화다. 분석과 같은 커밋을
        읽어 줄 번호가 분석 결과와 어긋나지 않게 한다.

        - step: 코드를 찾거나 읽었다. 그 전에 보낸 text는 답변이 아니다
        - text: 답변의 다음 부분
        - done: 전체 답변과 근거
        """
        snapshot = self._snapshots.open(repository, commit)
        task = AiTask(Feature.CHAT, repository)
        tools = CodeTools(self._search, snapshot, task)
        prompt = prompts.issue_answer(
            repository.full_name,
            messages[-1]["content"],
            issue=issue,
            analysis=json.dumps(analysis, ensure_ascii=False)[:MAX_ANALYSIS_CHARS],
            history=[
                {"role": message["role"], "content": message["content"][:HISTORY_CHARS]}
                for message in messages[:-1][-HISTORY_MESSAGES:]
            ],
            files=tools.overview(),
            allow_changes=allow_changes,
        )
        conversation = self._gemini.start_conversation(prompt, tools.declarations, task)
        yield from self._converse(conversation, tools, snapshot)

    def _converse(
        self, conversation: Conversation, tools: CodeTools, snapshot: CodeSnapshot
    ) -> Iterator[dict]:
        deadline = time.monotonic() + MAX_EXPLORE_SECONDS
        for turn in range(1, MAX_TURNS + 1):
            can_call = turn < MAX_TURNS and time.monotonic() < deadline
            stream = conversation.stream(can_call=can_call)
            answer = ""
            for text in stream:
                answer += text
                yield {"type": "text", "text": text}

            if not stream.calls:
                if not answer.strip():
                    raise GenerationError("AI가 빈 답변을 돌려줬습니다.")
                if note := self._note_unknown_files(answer, snapshot):
                    answer += note
                    yield {"type": "text", "text": note}
                yield {
                    "type": "done",
                    "answer": answer.strip(),
                    "sources": cited_sources(answer, snapshot),
                }
                return

            results = []
            for call in stream.calls:
                known = len(tools.steps)
                results.append((call, tools.run(call)))
                for step in tools.steps[known:]:
                    yield {"type": "step", "step": step}
            conversation.add_results(results)
        raise GenerationError("AI가 답변을 마치지 못했습니다.")

    def _note_unknown_files(self, answer: str, snapshot: CodeSnapshot) -> str:
        """없는 파일을 적었으면 답변 끝에 붙일 안내. 관련된 실제 파일을 함께 알린다."""
        notes = []
        for path in unknown_files(answer, snapshot):
            related = self._search.related_files(snapshot, path, top_k=RELATED_FILES)
            names = ", ".join(f"`{item}`" for item in related) or "없음"
            notes.append(
                f"> `{path}` 파일은 분석한 코드에 없습니다. 관련된 파일: {names}"
            )
        return "".join(f"\n\n{note}" for note in notes)


def unknown_files(answer: str, snapshot: CodeSnapshot) -> list[str]:
    """답변에 적힌 코드 파일 중 저장소에 없는 것. 모델이 이름을 짐작해 쓰는 일이 있다."""
    known = [f"/{path}" for path in snapshot.paths]
    found = dict.fromkeys(path for path, _, _ in _CITATION.findall(answer))
    return [
        path
        for path in found
        # 폴더 없이 적은 이름은 예시일 때가 많고, 코드가 아닌 파일은 스냅샷에 없다.
        if "/" in path.lstrip("/.")
        and not path.startswith("//")
        and PurePosixPath(path).suffix.lower() in GRAMMARS
        and not any(item.endswith(f"/{path.lstrip('/.')}") for item in known)
    ]


def cited_sources(answer: str, snapshot: CodeSnapshot) -> list[dict]:
    """답변에 적힌 위치 중 저장소에 실제로 있는 것만 근거로 돌려준다."""
    sources: dict[tuple, dict] = {}
    for path, start, end in _CITATION.findall(answer):
        lines = snapshot.lines_of(path)
        if lines is None:
            continue
        first = last = None
        if start and 1 <= int(start) <= len(lines):
            first = int(start)
            last = min(max(int(end or first), first), len(lines))
        sources[path, first, last] = {
            "path": path,
            "start_line": first,
            "end_line": last,
            "github_url": snapshot.url_of(path, first or 0, last or 0),
        }
    # 줄 번호까지 적은 파일은 파일만 가리키는 항목을 뺀다.
    detailed = {path for path, first, _ in sources if first}
    return [
        source
        for (path, first, _), source in sources.items()
        if first or path not in detailed
    ]
