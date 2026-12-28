"""저장소 문서와 코드를 근거로 질문에 답한다"""

from app.clients.gemini_client import GeminiClient
from app.core.repository import RepositoryRef
from app.generation import prompts
from app.search.search_service import SearchService
from app.usage.ai_task import AiTask, Feature

CONTEXT_CHUNKS = 6
HISTORY_MESSAGES = 4
HISTORY_CHARS = 1_000
# 질문마다 함께 보내므로 길이가 곧 비용이다. 라이선스는 앞부분만으로 종류를 알 수 있다.
DOCUMENT_CHARS = {"README": 8_000, "CONTRIBUTING": 6_000, "LICENSE": 1_000}


class ChatService:
    def __init__(self, gemini: GeminiClient, search: SearchService):
        self._gemini = gemini
        self._search = search

    def answer(self, repository: RepositoryRef, messages: list[dict]) -> dict:
        """messages의 마지막 항목이 질문이고 앞의 항목은 이전 대화다."""
        index = self._search.open(repository)
        question = messages[-1]["content"]
        task = AiTask(Feature.CHAT, repository)
        hits = self._search.search(index, question, task, top_k=CONTEXT_CHUNKS)

        documents = {
            document["path"]: document["content"][: DOCUMENT_CHARS[kind]]
            for kind, document in index.documents.items()
        }
        history = [
            {"role": message["role"], "content": message["content"][:HISTORY_CHARS]}
            for message in messages[:-1][-HISTORY_MESSAGES:]
        ]
        answer = self._gemini.generate(
            prompts.repository_answer(
                repository.full_name, question, documents, hits, history
            ),
            task,
        )
        return {
            "answer": answer,
            "sources": [
                {
                    "path": hit.chunk.path,
                    "start_line": hit.chunk.start_line,
                    "end_line": hit.chunk.end_line,
                    "github_url": repository.file_url(
                        index.commit,
                        hit.chunk.path,
                        hit.chunk.start_line,
                        hit.chunk.end_line,
                    ),
                }
                for hit in hits
            ],
        }
