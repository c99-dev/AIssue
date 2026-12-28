"""README 요약"""

import re

from app.core.exceptions import ValidationError
from app.core.prompts import prompts
from app.services.gemini_service import GeminiService

MAX_README_CHARS = 30_000

_IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
_LINK = re.compile(r"\[([^\]]*)\]\([^)]*\)")
_HTML_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)


class ReadmeSummarizer:
    def __init__(self, gemini: GeminiService):
        self._gemini = gemini

    def summarize(self, repo_name: str, content: str) -> str:
        text = clean_readme(content)
        if not text:
            raise ValidationError("요약할 README 내용이 없습니다.")
        return self._gemini.generate(
            prompts.readme_summary(repo_name, text[:MAX_README_CHARS])
        )


def clean_readme(content: str) -> str:
    """배지 이미지와 링크 주소처럼 요약에 필요 없는 부분을 뺀다."""
    content = _HTML_COMMENT.sub("", content)
    content = _IMAGE.sub("", content)
    return _LINK.sub(r"\1", content).strip()
