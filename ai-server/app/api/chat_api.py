"""저장소 질의응답 API"""

import json
import logging
from collections.abc import Iterator

from flask import Response
from flask_restx import Namespace, Resource, fields

from app.api.request import json_body, read_messages, services
from app.core.exceptions import AppError
from app.core.repository import RepositoryRef

logger = logging.getLogger(__name__)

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
    @chat_ns.response(200, "한 줄에 JSON 하나씩 보내는 step, text, done, error 이벤트")
    @chat_ns.response(404, "아직 분석하지 않은 저장소")
    def post(self, owner: str, name: str):
        """저장소의 문서와 코드를 근거로 마지막 질문에 답한다."""
        events = services().chat.answer(
            RepositoryRef(owner, name), read_messages(json_body())
        )
        return Response(_to_lines(events), mimetype="application/x-ndjson")


def _to_lines(events: Iterator[dict]) -> Iterator[str]:
    """답변을 시작한 뒤에는 상태 코드를 바꿀 수 없어 오류도 이벤트로 알린다."""
    try:
        for event in events:
            yield _line(event)
    except AppError as error:
        yield _line(
            {"type": "error", "error_code": error.error_code, "message": error.message}
        )
    except Exception:
        logger.exception("답변을 만드는 중 오류")
        yield _line(
            {
                "type": "error",
                "error_code": "INTERNAL_ERROR",
                "message": "서버 내부 오류가 발생했습니다.",
            }
        )


def _line(event: dict) -> str:
    return json.dumps(event, ensure_ascii=False) + "\n"
