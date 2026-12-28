"""저장소 인덱싱, 상태 조회, 검색, README 요약 API"""

from flask_restx import Namespace, Resource, fields

from app.api.request import (
    MAX_QUESTION_LENGTH,
    json_body,
    optional_integer,
    require_text,
    services,
)
from app.core.exceptions import IndexNotFoundError
from app.core.repository import RepositoryRef
from app.indexing.job_store import IndexingJob
from app.usage.ai_task import AiTask, Feature

repository_ns = Namespace("repository", description="저장소 인덱싱과 검색")

index_request = repository_ns.model(
    "IndexRequest",
    {
        "user_id": fields.Integer(description="완료 알림을 받을 사용자"),
        "max_source_mb": fields.Integer(
            description="테스트와 예제를 뺀 코드가 이보다 크면 거부한다. 없으면 서버 상한만 적용한다"
        ),
    },
)
search_request = repository_ns.model(
    "SearchRequest",
    {"query": fields.String(required=True, max_length=MAX_QUESTION_LENGTH)},
)


@repository_ns.route("/index")
class RepositoryIndex(Resource):
    @repository_ns.expect(index_request)
    @repository_ns.response(202, "분석 작업을 등록했거나 이미 진행 중")
    def post(self, owner: str, name: str):
        """저장소 분석을 요청한다. 새 커밋이 없으면 기존 인덱스를 쓰고 바로 끝난다."""
        data = json_body()
        job = services().indexing.request(
            RepositoryRef(owner, name),
            optional_integer(data, "user_id"),
            optional_integer(data, "max_source_mb"),
        )
        return _job_view(job), 202


@repository_ns.route("/status")
class RepositoryStatus(Resource):
    @repository_ns.response(200, "작업 상태. 실패한 작업도 200으로 원인을 돌려준다")
    @repository_ns.response(404, "분석한 적이 없는 저장소")
    def get(self, owner: str, name: str):
        """저장소 분석 상태를 조회한다."""
        job = services().jobs.get(RepositoryRef(owner, name))
        if job is None:
            raise IndexNotFoundError("분석한 적이 없는 저장소입니다.")
        return _job_view(job)


@repository_ns.route("/search")
class RepositorySearch(Resource):
    @repository_ns.expect(search_request)
    def post(self, owner: str, name: str):
        """질문과 관련된 코드를 찾는다. 답변은 생성하지 않는다."""
        query = require_text(json_body(), "query", MAX_QUESTION_LENGTH)
        search = services().search
        repository = RepositoryRef(owner, name)
        index = search.open(repository)
        task = AiTask(Feature.CODE_SEARCH, repository)
        return {
            "commit_sha": index.commit,
            "results": [
                {
                    "path": hit.chunk.path,
                    "start_line": hit.chunk.start_line,
                    "end_line": hit.chunk.end_line,
                    "content": hit.chunk.content,
                    "similarity": hit.similarity and round(hit.similarity, 4),
                }
                for hit in search.search(index, query, task)
            ],
        }


@repository_ns.route("/readme-summary")
class ReadmeSummary(Resource):
    def post(self, owner: str, name: str):
        """분석한 저장소의 README를 한국어로 요약한다. README가 없으면 null이다."""
        return {"summary": services().readme.summarize(RepositoryRef(owner, name))}


def _job_view(job: IndexingJob) -> dict:
    estimated = job.estimated_completion()
    return {
        "repository": job.repository.full_name,
        "status": job.status,
        "progress": job.progress,
        "current_step": job.step,
        "error_code": job.error_code,
        "error_message": job.error_message,
        "commit_sha": job.commit_sha,
        "started_at": job.started_at,
        "completed_at": job.finished_at,
        "estimated_completion": estimated.isoformat() if estimated else None,
    }
