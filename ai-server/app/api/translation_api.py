"""번역 API"""

from flask_restx import Namespace, Resource, fields

from app.api.request import json_body, require_text, services

MAX_TEXT_LENGTH = 1000

translation_ns = Namespace("translation", description="번역")

translation_request = translation_ns.model(
    "TranslationRequest",
    {"text": fields.String(required=True, max_length=MAX_TEXT_LENGTH)},
)


@translation_ns.route("")
class Translation(Resource):
    @translation_ns.expect(translation_request)
    def post(self):
        """저장소 설명을 한국어로 번역한다."""
        text = require_text(json_body(), "text", MAX_TEXT_LENGTH)
        return {"text": services().translator.to_korean(text)}
