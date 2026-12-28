"""AI가 저장소를 살펴볼 때 쓰는 도구

인덱스에 든 코드만 읽는다. 이슈에 숨긴 지시로 모델이 엉뚱한 경로를 요청해도 서버의
다른 파일에는 닿지 않는다.
"""

from collections import Counter
from difflib import get_close_matches
from pathlib import PurePosixPath

from app.clients.gemini_conversation import Tool, ToolCall
from app.generation import prompts
from app.search.code_chunk import CodeChunk, is_supporting
from app.search.code_index import CodeIndex, SearchHit
from app.search.search_service import SearchService
from app.usage.ai_task import AiTask

SEARCH_RESULTS = 5
MAX_READ_LINES = 200
MAX_LISTED_PATHS = 150

SEARCH_CODE = Tool(
    "search_code",
    "저장소에서 관련 코드를 찾는다. 의미와 낱말을 함께 비교한다.",
    {
        "type": "object",
        "properties": {
            "query": {
                "type": "string",
                "description": "찾을 동작을 설명하는 영어 문장. 함수명이나 오류명을 알면 그대로 넣는다.",
            }
        },
        "required": ["query"],
    },
)
READ_FILE = Tool(
    "read_file",
    f"파일의 코드를 줄 번호와 함께 읽는다. 한 번에 {MAX_READ_LINES}줄까지 읽는다.",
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

    def __init__(self, search: SearchService, index: CodeIndex, task: AiTask):
        self._search = search
        self._index = index
        self._task = task
        self._shown: set[CodeChunk] = set()
        self.steps: list[dict[str, str]] = []

    def run(self, call: ToolCall) -> str:
        """도구를 실행한다. 잘못된 요청은 모델이 고쳐 부를 수 있게 글로 알려 준다."""
        if call.name == SEARCH_CODE.name:
            return self._search_code(str(call.arguments.get("query") or "").strip())
        if call.name == READ_FILE.name:
            try:
                start = int(call.arguments.get("start_line") or 1)
                end = int(call.arguments.get("end_line") or start + MAX_READ_LINES)
            except (TypeError, ValueError):
                return "줄 번호는 정수로 적어야 합니다."
            return self._read_file(str(call.arguments.get("path") or ""), start, end)
        return f"{call.name}은(는) 없는 도구입니다."

    def show(self, hits: list[SearchHit]) -> str:
        """검색 결과를 모델에 보일 글로 바꾼다. 이미 보여 준 코드는 위치만 적는다."""
        blocks = []
        for hit in hits:
            chunk = hit.chunk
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
        """테스트와 예제를 뺀 파일 목록. 많으면 폴더별 개수만 적는다."""
        paths = [path for path in self._index.paths if not is_supporting(path)]
        if len(paths) <= MAX_LISTED_PATHS:
            return "\n".join(paths)
        folders = Counter(str(PurePosixPath(path).parent) for path in paths)
        return "\n".join(
            f"{folder}/ (파일 {count}개)"
            for folder, count in folders.most_common(MAX_LISTED_PATHS)
        )

    def _search_code(self, query: str) -> str:
        if not query:
            return "query에 찾을 내용을 적어야 합니다."
        self.steps.append({"type": "search", "target": query})
        return self.show(
            self._search.search(self._index, query, self._task, top_k=SEARCH_RESULTS)
        )

    def _read_file(self, path: str, start: int, end: int) -> str:
        lines = self._index.lines_of(path)
        if lines is None:
            similar = get_close_matches(path, self._index.paths, n=5, cutoff=0.5)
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
