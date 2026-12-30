"""AI가 저장소를 살펴볼 때 쓰는 도구

스냅샷에 든 파일만 읽는다. 이슈에 숨긴 지시로 모델이 엉뚱한 경로를 요청해도 서버의
다른 파일에는 닿지 않는다.
"""

from collections import Counter
from difflib import get_close_matches
from pathlib import PurePosixPath

from app.clients.gemini_conversation import Tool, ToolCall
from app.generation import prompts
from app.search.code_search import CodeSearch
from app.source.code_chunk import CodeChunk, is_supporting
from app.source.code_snapshot import CodeSnapshot
from app.usage.ai_task import AiTask

SEARCH_RESULTS = 5
TEST_RESULTS = 3
MAX_READ_LINES = 200
MAX_LISTED_PATHS = 150

SEARCH_CODE = Tool(
    "search_code",
    "저장소에서 관련 코드를 찾는다. 낱말과 의미를 함께 비교한다.",
    {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "찾을 동작을 설명하는 영어 문장. 함수명이나 오류명을 알면 그대로 넣는다.",
            },
            "target": {
                "type": "string",
                "enum": ["code", "tests"],
                "description": "tests면 테스트와 예제에서 찾는다. 기본은 code다.",
            },
        },
        "required": ["query"],
    },
)
READ_FILE = Tool(
    "read_file",
    f"코드나 문서를 줄 번호와 함께 읽는다. 한 번에 {MAX_READ_LINES}줄까지 읽는다.",
    {
        "type": "object",
        "properties": {
            "path": {"type": "string", "description": "저장소 안의 파일 경로"},
            "start_line": {"type": "integer"},
            "end_line": {"type": "integer"},
        },
        "required": ["path", "start_line", "end_line"],
    },
)


class CodeTools:
    """저장소 하나를 살펴본다. 무엇을 찾고 읽었는지 steps에 남긴다."""

    declarations = [SEARCH_CODE, READ_FILE]

    def __init__(self, search: CodeSearch, snapshot: CodeSnapshot, task: AiTask):
        self.search = search
        self.snapshot = snapshot
        self.task = task
        self._shown: set[CodeChunk] = set()
        self.steps: list[dict[str, str]] = []

    def for_new_conversation(self) -> "CodeTools":
        """보여 준 코드를 잊은 도구. 살펴본 과정은 이어서 남긴다."""
        tools = CodeTools(self.search, self.snapshot, self.task)
        tools.steps = self.steps
        return tools

    def add_step(self, kind: str, target: str) -> dict:
        """살펴본 과정을 남기고 화면에 알릴 이벤트를 돌려준다."""
        self.steps.append({"type": kind, "target": target})
        return {"type": "step", "step": self.steps[-1]}

    def run(self, call: ToolCall) -> str:
        """도구를 실행한다. 잘못된 요청은 모델이 고쳐 부를 수 있게 글로 알려 준다."""
        if call.name == SEARCH_CODE.name:
            query = str(call.arguments.get("query") or "").strip()
            return self._search_code(query, call.arguments.get("target") == "tests")
        if call.name == READ_FILE.name:
            try:
                start = int(call.arguments.get("start_line") or 1)
                end = int(call.arguments.get("end_line") or start + MAX_READ_LINES)
            except (TypeError, ValueError):
                return "줄 번호는 정수로 적어야 합니다."
            return self._read_file(str(call.arguments.get("path") or ""), start, end)
        return f"{call.name}은(는) 없는 도구입니다."

    def show(self, chunks: list[CodeChunk]) -> str:
        """찾은 코드를 모델에 보일 글로 바꾼다. 이미 보여 준 코드는 위치만 적는다."""
        blocks = []
        for chunk in chunks:
            if chunk in self._shown:
                blocks.append(
                    f"{chunk.path}:{chunk.start_line}-{chunk.end_line} (앞에서 보여 준 코드)"
                )
                continue
            self._shown.add(chunk)
            blocks.append(
                prompts.numbered_code(
                    chunk.path, chunk.start_line, chunk.content.split("\n"), chunk.scope
                )
            )
        return "\n".join(blocks) or "찾은 코드가 없습니다."

    def overview(self) -> str:
        """문서와, 테스트와 예제를 뺀 코드의 목록. 많으면 폴더별 개수만 적는다."""
        code = [path for path in self.snapshot.code if not is_supporting(path)]
        if len(code) > MAX_LISTED_PATHS:
            folders = Counter(str(PurePosixPath(path).parent) for path in code)
            code = [
                f"{folder}/ (파일 {count}개)"
                for folder, count in folders.most_common(MAX_LISTED_PATHS)
            ]
        return "\n".join([*self.snapshot.documents, *code])

    def _search_code(self, query: str, in_tests: bool) -> str:
        if not query:
            return "query에 찾을 내용을 적어야 합니다."
        self.steps.append({"type": "search", "target": query})
        if in_tests:
            found = self.search.search_tests(self.snapshot, query, top_k=TEST_RESULTS)
        else:
            found = self.search.search(
                self.snapshot, query, self.task, top_k=SEARCH_RESULTS
            )
        return self.show(found)

    def _read_file(self, path: str, start: int, end: int) -> str:
        lines = self.snapshot.lines_of(path)
        if lines is None:
            similar = get_close_matches(path, self.snapshot.paths, n=5, cutoff=0.5)
            return (
                f"{path} 파일이 없습니다. 비슷한 경로: {', '.join(similar) or '없음'}"
            )
        start = max(start, 1)
        end = min(end, start + MAX_READ_LINES - 1, len(lines))
        if start > end:
            return f"{path}는 {len(lines)}줄입니다. 줄 번호를 다시 확인하세요."
        self.steps.append({"type": "read", "target": f"{path}:{start}-{end}"})
        code = prompts.numbered_code(path, start, lines[start - 1 : end])
        return f"{code}\n전체 {len(lines)}줄 중 {start}-{end}줄"
