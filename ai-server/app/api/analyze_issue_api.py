"""이슈 분석 API"""

from flask_restx import Namespace, Resource, fields

from app.api import json_body, services
from app.core.repository import RepositoryRef
from app.core.validators import require_text

issue_ns = Namespace("issue", description="이슈 분석")

issue_request = issue_ns.model(
    "IssueAnalysisRequest",
    {
        "repoUrl": fields.String(
            required=True, example="https://github.com/pallets/flask"
        ),
        "title": fields.String(required=True),
        "body": fields.String(),
    },
)


@issue_ns.route("/analyze-issue")
class AnalyzeIssue(Resource):
    @issue_ns.expect(issue_request)
    @issue_ns.response(404, "아직 분석하지 않은 저장소")
    @issue_ns.response(502, "AI 호출 실패. 결과를 저장하면 안 된다")
    def post(self):
        """이슈와 관련된 코드를 찾고 해결 방향을 제안한다."""
        data = json_body()
        body = data.get("body")
        return services().issues.analyze(
            RepositoryRef.parse(data.get("repoUrl")),
            require_text(data, "title"),
            body if isinstance(body, str) else "",
        )
