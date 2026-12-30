"""프로젝트가 AI로 만든 기여를 받는지 기여 문서에서 읽는다"""

import json
import logging
import re
from dataclasses import dataclass

from app.clients.gemini_client import GeminiClient
from app.core.exceptions import GenerationError
from app.generation import prompts
from app.usage.ai_task import AiTask, Feature

logger = logging.getLogger(__name__)

LEVELS = ("prohibited", "conditional", "unspecified")
MAX_EXCERPTS_CHARS = 10_000
MAX_QUOTE_CHARS = 600

_SCHEMA = {
    "type": "object",
    "properties": {
        "level": {"type": "string", "enum": list(LEVELS)},
        "evidence": {"type": "integer"},
        "summary": {"type": "string"},
    },
    "required": ["level", "evidence", "summary"],
}
# ai는 다른 낱말의 일부로 흔해 대문자만 찾는다.
_AI = re.compile(
    r"\bAI\b|\bA\.I\.|(?i:\bLLMs?\b|\b(?:chat)?gpt\b|\bcopilot\b|\bclaude\b|\bgenai\b|"
    r"\bgenerative\b|\bcoding agents?\b|\blanguage models?\b)"
)
_AI_FILE = re.compile(r"(^|[/_\-.])(ai|llms?|genai)([_\-.]|$)", re.IGNORECASE)
# 인용문으로 보여 줄 때 빼는 제목 표시와 HTML 주석, 태그
_MARKUP = re.compile(r"\A#+ |<!--|-->|</?[a-z][\w-]*(\s[^<>]*)?>")
_HEADING = re.compile(r"#{1,6} |[^\n]+\n[=\-~^\"']{3,}\s*$")


@dataclass(frozen=True)
class Document:
    path: str
    content: str


class PolicyReader:
    def __init__(self, gemini: GeminiClient):
        self._gemini = gemini

    def read(self, documents: list[Document]) -> dict:
        """AI가 나오는 부분이 없으면 AI를 부르지 않고 규칙이 없다고 알린다.

        근거는 모델이 옮겨 적은 글이 아니라 고른 부분의 원문을 돌려준다.
        """
        excerpts = _limit(
            [
                (document.path, text)
                for document in documents
                for text in find_ai_sections(document)
            ]
        )
        if not excerpts:
            return {"level": "unspecified", "summary": "", "quote": None, "path": None}

        text = self._gemini.generate(
            prompts.contribution_policy(excerpts),
            AiTask(Feature.POLICY),
            schema=_SCHEMA,
            max_output_tokens=1024,
        )
        try:
            answer = json.loads(text)
            level, summary = answer["level"], str(answer["summary"]).strip()
            number = int(answer["evidence"])
        except (ValueError, KeyError, TypeError) as error:
            raise GenerationError("AI 답변 형식이 올바르지 않습니다.") from error
        if level not in LEVELS or not 1 <= number <= len(excerpts):
            raise GenerationError("AI 답변 형식이 올바르지 않습니다.")
        if level == "unspecified":
            return {"level": level, "summary": "", "quote": None, "path": None}
        path, quote = excerpts[number - 1]
        return {
            "level": level,
            "summary": summary,
            "quote": _MARKUP.sub("", quote).strip()[:MAX_QUOTE_CHARS],
            "path": path,
        }


def find_ai_sections(document: Document) -> list[str]:
    """AI가 나오는 문단. 제목에 나오면 그 아래 문단도 모두 고른다."""
    is_ai_file = bool(_AI_FILE.search(document.path))
    is_ai_section = False
    found = []
    for block in re.split(r"\n\s*\n", document.content.replace("\r\n", "\n")):
        block = block.strip("\n")
        if not block.strip():
            continue
        if _HEADING.match(block):
            is_ai_section = bool(_AI.search(block.split("\n")[0]))
        if is_ai_file or is_ai_section or _AI.search(block):
            found.append(block)
    return found


def _limit(excerpts: list[tuple[str, str]]) -> list[tuple[str, str]]:
    chosen, length = [], 0
    for path, text in excerpts:
        length += len(text)
        if chosen and length > MAX_EXCERPTS_CHARS:
            break
        chosen.append((path, text[:MAX_EXCERPTS_CHARS]))
    return chosen
