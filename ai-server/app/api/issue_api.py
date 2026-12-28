"""이슈 분석과 질의응답 API"""

from flask_restx import Namespace, Resource, fields

from app.api.event_stream import stream_events
from app.api.request_reader import (
    json_body,
    read_commit,
    read_flag,
    read_issue,
    read_messages,
    services,
)
from app.core.repository import RepositoryRef

issue_ns = Namespace("issue", description="이슈 분석과 질의응답")

comment_model = issue_ns.model(
    "Comment",
    {
        "author": fields.String,
        "body": fields.String,
        "is_maintainer": fields.Boolean(required=True),
    },
)
issue_model = issue_ns.model(
    "Issue",
    {
        "title": fields.String(required=True),
        "body": fields.String,
        "comments": fields.List(
            fields.Nested(comment_model), description="질문할 때는 쓰지 않는다"
        ),
    },
)
analysis_request = issue_ns.model(
    "AnalysisRequest",
    {
        "issue": fields.Nested(issue_model, required=True),
        "allow_changes": fields.Boolean(
            required=True, description="거짓이면 고친 코드를 제안하지 않는다"
        ),
    },
)
message_model = issue_ns.model(
    "Message",
    {
        "role": fields.String(required=True, enum=["user", "assistant"]),
        "content": fields.String(required=True),
    },
)
chat_request = issue_ns.inherit(
    "ChatRequest",
    analysis_request,
    {
        "commit_sha": fields.String(required=True, description="분석한 커밋"),
        "analysis": fields.Raw(required=True, description="분석 결과"),
        "messages": fields.List(fields.Nested(message_model), required=True),
    },
)


@issue_ns.route("/issue-analysis")
class IssueAnalysis(Resource):
    @issue_ns.expect(analysis_request)
    @issue_ns.response(200, "한 줄에 JSON 하나씩 보내는 progress, step, done, error")
    def post(self, owner: str, name: str):
        """최신 커밋에서 이슈와 관련된 코드를 찾고 어떻게 고칠지 안내한다."""
        data = json_body()
        return stream_events(
            services().issues.analyze(
                RepositoryRef(owner, name),
                read_issue(data),
                allow_changes=read_flag(data, "allow_changes"),
            )
        )


@issue_ns.route("/chat")
class Chat(Resource):
    @issue_ns.expect(chat_request)
    @issue_ns.response(200, "한 줄에 JSON 하나씩 보내는 step, text, done, error")
    def post(self, owner: str, name: str):
        """분석한 커밋의 코드와 문서를 근거로 마지막 질문에 답한다."""
        data = json_body()
        analysis = data.get("analysis")
        return stream_events(
            services().chat.answer(
                RepositoryRef(owner, name),
                read_commit(data),
                read_messages(data),
                issue=read_issue(data),
                analysis=analysis if isinstance(analysis, dict) else {},
                allow_changes=read_flag(data, "allow_changes"),
            )
        )
