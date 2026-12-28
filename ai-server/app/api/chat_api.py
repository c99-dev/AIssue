"""저장소 질의응답 API"""

from flask_restx import Namespace, Resource, fields

from app.api.request import json_body, read_messages, services
from app.core.repository import RepositoryRef

chat_ns = Namespace("chat", description="저장소 질의응답")

message_model = chat_ns.model(
    "Message",
    {
        "role": fields.String(required=True, enum=["user", "assistant"]),
        "content": fields.String(required=True),
    },
)
chat_request = chat_ns.model(
    "ChatRequest",
    {"messages": fields.List(fields.Nested(message_model), required=True)},
)


@chat_ns.route("/chat")
class Chat(Resource):
    @chat_ns.expect(chat_request)
    @chat_ns.response(404, "아직 분석하지 않은 저장소")
    def post(self, owner: str, name: str):
        """저장소의 문서와 코드를 근거로 마지막 질문에 답한다."""
        return services().chat.answer(
            RepositoryRef(owner, name), read_messages(json_body())
        )
