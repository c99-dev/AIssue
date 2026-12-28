"""README 요약"""

import re

from app.clients.gemini_client import GeminiClient
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.search.index_store import IndexStore
from app.usage.ai_task import AiTask, Feature

MAX_README_CHARS = 12_000

_IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
_LINK = re.compile(r"\[([^\]]*)\]\([^)]*\)")
_HTML_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)


class ReadmeSummarizer:
    def __init__(self, gemini: GeminiClient, store: IndexStore):
        self._gemini = gemini
        self._store = store

    def summarize(self, repository: RepositoryRef) -> str | None:
        """분석한 README를 요약한다. 한 번 만든 요약은 인덱스와 함께 저장해 다시 쓴다."""
        index = self._store.load(repository)
        readme = index.documents.get("README")
        text = clean_readme(readme["content"]) if readme else ""
        if not text:
            return None
        if "summary" not in readme:
            readme["summary"] = self._gemini.generate(
                prompts.readme_summary(repository.full_name, text[:MAX_README_CHARS]),
                AiTask(Feature.README_SUMMARY, repository),
                max_output_tokens=2048,
            )
            self._store.save_documents(repository, index)
        return readme["summary"]


def clean_readme(content: str) -> str:
    """배지 이미지와 링크 주소처럼 요약에 필요 없는 부분을 뺀다."""
    content = _HTML_COMMENT.sub("", content)
    content = _IMAGE.sub("", content)
    return _LINK.sub(r"\1", content).strip()
