"""저장소 인덱싱, 상태 조회, 검색, 요약 API"""

from flask_restx import Namespace, Resource, fields

from app.api import json_body, services
from app.core.exceptions import IndexNotFoundError, ValidationError
from app.core.repository import RepositoryRef
from app.core.response_utils import success_response
from app.core.validators import MAX_QUERY_LENGTH, require_text
from app.services.status_service import IndexingJob

repository_ns = Namespace("repository", description="저장소 인덱싱과 검색")

index_request = repository_ns.model(
    "IndexRequest",
    {
        "repo_url": fields.String(
            required=True, example="https://github.com/pallets/flask"
        ),
        "user_id": fields.Integer(description="완료 알림을 받을 사용자"),
    },
)
search_request = repository_ns.model(
    "SearchRequest",
    {
        "repo_name": fields.String(required=True, example="pallets/flask"),
        "query": fields.String(required=True, max_length=MAX_QUERY_LENGTH),
    },
)
readme_request = repository_ns.model(
    "ReadmeSummaryRequest",
    {
        "repo_name": fields.String(required=True, example="pallets/flask"),
        "readme_content": fields.String(required=True),
    },
)
translation_request = repository_ns.model(
    "TranslationRequest", {"text": fields.String(required=True, max_length=1000)}
)


@repository_ns.route("/index")
class RepositoryIndex(Resource):
    @repository_ns.expect(index_request)
    @repository_ns.response(202, "분석 작업을 등록했거나 이미 진행 중")
    def post(self):
        """저장소 분석을 요청한다. 새 커밋이 없으면 기존 인덱스를 쓰고 바로 끝난다."""
        data = json_body()
        user_id = data.get("user_id")
        if user_id is not None and not isinstance(user_id, int):
            raise ValidationError("user_id는 정수여야 합니다.")

        job, created = services().indexing.request(
            RepositoryRef.parse(data.get("repo_url")), user_id
        )
        message = "분석을 시작했습니다." if created else "이미 분석하고 있습니다."
        return success_response(_job_view(job), message, 202)


@repository_ns.route("/status/<string:owner>/<string:name>")
class RepositoryStatus(Resource):
    @repository_ns.response(200, "작업 상태. 실패한 작업도 200으로 원인을 돌려준다")
    @repository_ns.response(404, "분석한 적이 없는 저장소")
    def get(self, owner: str, name: str):
        """저장소 분석 상태를 조회한다."""
        job = services().jobs.get(RepositoryRef(owner, name))
        if job is None:
            raise IndexNotFoundError("분석한 적이 없는 저장소입니다.")
        return success_response(_job_view(job))


@repository_ns.route("/search")
class RepositorySearch(Resource):
    @repository_ns.expect(search_request)
    def post(self):
        """질문과 관련된 코드를 찾는다. 답변은 생성하지 않는다."""
        data = json_body()
        repository = RepositoryRef.parse(data.get("repo_name"))
        query = require_text(data, "query", MAX_QUERY_LENGTH)

        search = services().search
        index = search.open(repository)
        hits = search.search(index, query)
        return success_response(
            {
                "repo_name": repository.full_name,
                "commit_sha": index.commit,
                "results": [
                    {
                        "path": hit.chunk.path,
                        "start_line": hit.chunk.start_line,
                        "end_line": hit.chunk.end_line,
                        "content": hit.chunk.content,
                        "similarity": round(hit.similarity, 4),
                    }
                    for hit in hits
                ],
            }
        )


@repository_ns.route("/summarize-readme")
class ReadmeSummary(Resource):
    @repository_ns.expect(readme_request)
    def post(self):
        """README를 한국어로 요약한다."""
        data = json_body()
        repository = RepositoryRef.parse(data.get("repo_name"))
        summary = services().readme.summarize(
            repository.full_name, require_text(data, "readme_content")
        )
        return success_response({"summary": summary})


@repository_ns.route("/translate")
class Translation(Resource):
    @repository_ns.expect(translation_request)
    def post(self):
        """저장소 설명을 한국어로 번역한다."""
        text = require_text(json_body(), "text", 1000)
        return success_response(
            {"translated_text": services().translator.to_korean(text)}
        )


def _job_view(job: IndexingJob) -> dict:
    estimated = job.estimated_completion()
    return {
        "repo_name": job.repository.full_name,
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
