"""서비스 조립"""

from dataclasses import dataclass

from app.clients.gemini_client import GeminiClient
from app.clients.git_client import GitClient
from app.core.config import Config
from app.generation.change_review import ChangeReviewer
from app.generation.chat_service import ChatService
from app.generation.issue_analyzer import IssueAnalyzer
from app.generation.policy_reader import PolicyReader
from app.search.code_search import CodeSearch
from app.search.embedder import CodeEmbedder
from app.search.vector_store import VectorStore
from app.source.snapshot_store import SnapshotStore
from app.source.source_loader import SourceLoader
from app.usage.usage_store import UsageStore


@dataclass(frozen=True)
class Services:
    gemini: GeminiClient
    usage: UsageStore
    vectors: VectorStore
    issues: IssueAnalyzer
    chat: ChatService
    policies: PolicyReader


def build_services(
    config: Config, *, gemini: GeminiClient | None = None, git: GitClient | None = None
) -> Services:
    """외부와 통신하는 부분은 테스트에서 바꿔 끼울 수 있게 인자로 받는다."""
    usage = UsageStore(config.data_dir / "usage.db")
    vectors = VectorStore(config.data_dir / "vectors.db", config.vector_limit)
    gemini = gemini or GeminiClient(config, usage)
    snapshots = SnapshotStore(config, git or GitClient(config), SourceLoader(config))
    search = CodeSearch(config, CodeEmbedder(gemini, config, vectors))
    return Services(
        gemini=gemini,
        usage=usage,
        vectors=vectors,
        issues=IssueAnalyzer(gemini, snapshots, search, ChangeReviewer(config, gemini)),
        chat=ChatService(gemini, snapshots, search),
        policies=PolicyReader(gemini),
    )
