import logging

from flask import Blueprint, Flask, current_app, request
from flask_restx import Api
from werkzeug.exceptions import HTTPException

from app.container import Services
from app.core.config import Config
from app.core.exceptions import AppError, ValidationError
from app.core.response_utils import error_response

logger = logging.getLogger(__name__)


def services() -> Services:
    return current_app.extensions["services"]


def json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValidationError("JSON 본문이 필요합니다.")
    return data


def register_api(app: Flask, config: Config) -> None:
    from .analyze_issue_api import issue_ns
    from .chatbot_api import chatbot_ns
    from .repository_api import repository_ns

    blueprint = Blueprint("api", __name__)
    api = Api(
        blueprint,
        version="2.0",
        title="AIssue 분석 API",
        description="GitHub 저장소 인덱싱, 코드 검색, 이슈 분석, 질의응답",
        doc="/docs/" if config.enable_api_docs else False,
    )
    api.add_namespace(repository_ns, path="/repository")
    api.add_namespace(issue_ns, path="/issue")
    api.add_namespace(chatbot_ns, path="/chatbot")

    # 예외를 응답으로 바꾸는 곳을 한 군데로 모아 API마다 반복하지 않는다.
    @api.errorhandler(AppError)
    def handle_app_error(error: AppError):
        return error_response(error.message, error.error_code, error.status_code)

    @api.errorhandler(HTTPException)
    def handle_http_error(error: HTTPException):
        return error_response(error.description, "HTTP_ERROR", error.code)

    @api.errorhandler(Exception)
    def handle_unexpected(error: Exception):
        logger.exception("%s %s 처리 중 오류", request.method, request.path)
        return error_response("서버 내부 오류가 발생했습니다.", "INTERNAL_ERROR", 500)

    app.register_blueprint(blueprint)
