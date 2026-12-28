"""서비스 조립"""

from dataclasses import dataclass

from app.core.config import Config
from app.services.document_loader import DocumentLoader
from app.services.embeddings import CodeEmbedder
from app.services.faiss_service import IndexStore
from app.services.gemini_service import GeminiService
from app.services.github_service import GitHubService, GitService
from app.services.indexing_service import IndexingService, RepositoryIndexer
from app.services.issue_analyzer import IssueAnalyzer
from app.services.readme_summarizer import ReadmeSummarizer
from app.services.repository_context_service import RepositoryContextService
from app.services.search_service import SearchService
from app.services.status_service import JobStore
from app.services.translator import Translator


@dataclass(frozen=True)
class Services:
    gemini: GeminiService
    jobs: JobStore
    indexes: IndexStore
    indexing: IndexingService
    search: SearchService
    issues: IssueAnalyzer
    chat: RepositoryContextService
    readme: ReadmeSummarizer
    translator: Translator


def build_services(
    config: Config,
    *,
    gemini: GeminiService | None = None,
    github: GitHubService | None = None,
    git: GitService | None = None,
) -> Services:
    """외부와 통신하는 부분은 테스트에서 바꿔 끼울 수 있게 인자로 받는다."""
    gemini = gemini or GeminiService(config)
    embedder = CodeEmbedder(gemini, config)
    indexes = IndexStore(config)
    jobs = JobStore(config.data_dir / "jobs.db")
    search = SearchService(config, embedder, indexes)
    indexer = RepositoryIndexer(
        github or GitHubService(config),
        git or GitService(config),
        DocumentLoader(config),
        embedder,
        indexes,
    )
    return Services(
        gemini=gemini,
        jobs=jobs,
        indexes=indexes,
        indexing=IndexingService(config, jobs, indexer),
        search=search,
        issues=IssueAnalyzer(gemini, search),
        chat=RepositoryContextService(gemini, search),
        readme=ReadmeSummarizer(gemini, indexes),
        translator=Translator(gemini),
    )
