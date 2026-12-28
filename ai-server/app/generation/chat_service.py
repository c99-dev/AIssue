"""저장소 문서와 코드를 근거로 질문에 답한다"""

import re
import time
from collections.abc import Iterator

from app.clients.gemini_client import GeminiClient
from app.clients.gemini_conversation import Conversation
from app.core.exceptions import GenerationError
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.generation.code_tools import SEARCH_RESULTS, CodeTools
from app.search.code_index import CodeIndex
from app.search.search_service import SearchService
from app.usage.ai_task import AiTask, Feature

# 모델을 부르는 횟수와 더 찾아볼 수 있는 시간
MAX_TURNS = 4
MAX_EXPLORE_SECONDS = 60
HISTORY_MESSAGES = 4
HISTORY_CHARS = 1_000
# 질문마다 함께 보내므로 길이가 곧 비용이다. 라이선스는 앞부분만으로 종류를 알 수 있다.
DOCUMENT_CHARS = {"README": 8_000, "CONTRIBUTING": 6_000, "LICENSE": 1_000}

# 답변에 적은 근거. (src/app.py, src/app.py:10, src/app.py:10-20)
_CITATION = re.compile(r"([\w@+.\-/]*\w)(?::L?(\d+)(?:\s*[-–]\s*L?(\d+))?)?")


class ChatService:
    def __init__(self, gemini: GeminiClient, search: SearchService):
        self._gemini = gemini
        self._search = search

    def answer(self, repository: RepositoryRef, messages: list[dict]) -> Iterator[dict]:
        """답변을 만드는 과정을 이벤트로 돌려준다.

        messages의 마지막 항목이 질문이고 앞의 항목은 이전 대화다. 검색까지는 바로
        실행해, 분석하지 않은 저장소 같은 오류를 답변을 시작하기 전에 알린다.

        - step: 코드를 더 찾거나 읽었다. 그 전에 보낸 text는 답변이 아니다
        - text: 답변의 다음 부분
        - done: 전체 답변과 근거
        """
        index = self._search.open(repository)
        question = messages[-1]["content"]
        task = AiTask(Feature.CHAT, repository)
        tools = CodeTools(self._search, index, task)
        hits = self._search.search(index, question, task, top_k=SEARCH_RESULTS)

        prompt = prompts.repository_answer(
            repository.full_name,
            question,
            documents={
                document["path"]: document["content"][: DOCUMENT_CHARS[kind]]
                for kind, document in index.documents.items()
            },
            history=[
                {"role": message["role"], "content": message["content"][:HISTORY_CHARS]}
                for message in messages[:-1][-HISTORY_MESSAGES:]
            ],
            files=tools.overview(),
            code=tools.show(hits),
        )
        conversation = self._gemini.start_conversation(prompt, tools.declarations, task)
        return self._events(conversation, tools, repository, index)

    def _events(
        self,
        conversation: Conversation,
        tools: CodeTools,
        repository: RepositoryRef,
        index: CodeIndex,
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
                yield {
                    "type": "done",
                    "answer": answer.strip(),
                    "sources": cited_sources(answer, repository, index),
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


def cited_sources(
    answer: str, repository: RepositoryRef, index: CodeIndex
) -> list[dict]:
    """답변에 적힌 위치 중 저장소에 실제로 있는 것만 근거로 돌려준다."""
    documents = {document["path"] for document in index.documents.values()}
    sources: dict[tuple, dict] = {}
    for path, start, end in _CITATION.findall(answer):
        lines = index.lines_of(path)
        if lines is None and path not in documents:
            continue
        first = int(start) if start else None
        if lines is None or first is None or not 1 <= first <= len(lines):
            first = last = None
        else:
            last = min(max(int(end or first), first), len(lines))
        sources[path, first, last] = {
            "path": path,
            "start_line": first,
            "end_line": last,
            "github_url": repository.file_url(
                index.commit, path, first or 0, last or 0
            ),
        }
    # 줄 번호까지 적은 파일은 파일만 가리키는 항목을 뺀다.
    detailed = {path for path, first, _ in sources if first}
    return [
        source
        for (path, first, _), source in sources.items()
        if first or path not in detailed
    ]
