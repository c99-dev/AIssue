"""서비스 조립"""

from dataclasses import dataclass

from app.clients.backend_client import BackendClient
from app.clients.gemini_client import GeminiClient
from app.clients.git_client import GitClient
from app.clients.github_client import GitHubClient
from app.core.config import Config
from app.generation.chat_service import ChatService
from app.generation.issue_analyzer import IssueAnalyzer
from app.generation.readme_summarizer import ReadmeSummarizer
from app.generation.translator import Translator
from app.indexing.indexing_service import IndexingService
from app.indexing.job_store import JobStore
from app.indexing.repository_indexer import RepositoryIndexer
from app.indexing.source_loader import SourceLoader
from app.search.embedder import CodeEmbedder
from app.search.index_store import IndexStore
from app.search.search_service import SearchService
from app.usage.usage_store import UsageStore


@dataclass(frozen=True)
class Services:
    gemini: GeminiClient
    usage: UsageStore
    jobs: JobStore
    indexes: IndexStore
    indexing: IndexingService
    search: SearchService
    issues: IssueAnalyzer
    chat: ChatService
    readme: ReadmeSummarizer
    translator: Translator


def build_services(
    config: Config,
    *,
    gemini: GeminiClient | None = None,
    github: GitHubClient | None = None,
    git: GitClient | None = None,
) -> Services:
    """외부와 통신하는 부분은 테스트에서 바꿔 끼울 수 있게 인자로 받는다."""
    usage = UsageStore(config.data_dir / "usage.db")
    gemini = gemini or GeminiClient(config, usage)
    embedder = CodeEmbedder(gemini, config)
    indexes = IndexStore(config)
    jobs = JobStore(config.data_dir / "jobs.db")
    search = SearchService(config, embedder, indexes)
    indexer = RepositoryIndexer(
        github or GitHubClient(config),
        git or GitClient(config),
        SourceLoader(config),
        embedder,
        indexes,
    )
    return Services(
        gemini=gemini,
        usage=usage,
        jobs=jobs,
        indexes=indexes,
        indexing=IndexingService(config, jobs, indexer, BackendClient(config)),
        search=search,
        issues=IssueAnalyzer(gemini, search),
        chat=ChatService(gemini, search),
        readme=ReadmeSummarizer(gemini, indexes),
        translator=Translator(gemini),
    )
