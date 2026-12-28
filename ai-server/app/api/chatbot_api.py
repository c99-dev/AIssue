"""저장소 질의응답 API"""

from flask_restx import Namespace, Resource, fields

from app.api import json_body, services
from app.core.repository import RepositoryRef
from app.core.validators import read_messages

chatbot_ns = Namespace("chatbot", description="저장소 질의응답")

message_model = chatbot_ns.model(
    "Message",
    {
        "role": fields.String(required=True, enum=["user", "assistant"]),
        "content": fields.String(required=True),
    },
)
question_request = chatbot_ns.model(
    "RepositoryQuestion",
    {
        "repo_name": fields.String(required=True, example="pallets/flask"),
        "messages": fields.List(fields.Nested(message_model), required=True),
    },
)


@chatbot_ns.route("/ask-repository")
class AskRepositoryQuestion(Resource):
    @chatbot_ns.expect(question_request)
    @chatbot_ns.response(404, "아직 분석하지 않은 저장소")
    def post(self):
        """저장소의 문서와 코드를 근거로 마지막 질문에 답한다."""
        data = json_body()
        return services().chat.answer(
            RepositoryRef.parse(data.get("repo_name")), read_messages(data)
        )
