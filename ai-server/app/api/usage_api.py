"""AI 사용량 API"""

from flask import request
from flask_restx import Namespace, Resource

from app.api.request_reader import services
from app.core.exceptions import ValidationError

MAX_DAYS = 365

usage_ns = Namespace("usage", description="AI 사용량")


@usage_ns.route("")
class Usage(Resource):
    @usage_ns.param("days", f"조회할 기간. 1~{MAX_DAYS}일이고 기본은 30일이다")
    def get(self):
        """기간 안에 AI를 부른 횟수, 토큰, 비용을 돌려준다."""
        value = request.args.get("days", "30")
        if (
            not value.isascii()
            or not value.isdigit()
            or not 1 <= int(value) <= MAX_DAYS
        ):
            raise ValidationError(f"days는 1부터 {MAX_DAYS} 사이의 정수여야 합니다.")
        return services().usage.summarize(int(value))
