import logging

from flask import Blueprint, Flask, request
from flask_restx import Api
from werkzeug.exceptions import HTTPException

from app.api.chat_api import chat_ns
from app.api.issue_api import issue_ns
from app.api.repository_api import repository_ns
from app.api.translation_api import translation_ns
from app.api.usage_api import usage_ns
from app.core.config import Config
from app.core.exceptions import AppError
from app.core.responses import error_response

logger = logging.getLogger(__name__)


def register_api(app: Flask, config: Config) -> None:
    blueprint = Blueprint("api", __name__)
    api = Api(
        blueprint,
        version="3.0",
        title="AIssue 분석 API",
        description="GitHub 저장소 인덱싱, 코드 검색, 이슈 분석, 질의응답",
        doc="/docs/" if config.enable_api_docs else False,
    )
    for namespace in (repository_ns, issue_ns, chat_ns):
        api.add_namespace(namespace, path="/repositories/<string:owner>/<string:name>")
    api.add_namespace(translation_ns, path="/translations")
    api.add_namespace(usage_ns, path="/usage")

    # 예외를 응답으로 바꾸는 곳을 한 군데로 모아 API마다 반복하지 않는다.
    @api.errorhandler(AppError)
    def handle_app_error(error: AppError):
        return error_response(error.error_code, error.message, error.status_code)

    @api.errorhandler(HTTPException)
    def handle_http_error(error: HTTPException):
        return error_response("HTTP_ERROR", error.description, error.code)

    @api.errorhandler(Exception)
    def handle_unexpected(error: Exception):
        logger.exception("%s %s 처리 중 오류", request.method, request.path)
        return error_response("INTERNAL_ERROR", "서버 내부 오류가 발생했습니다.", 500)

    app.register_blueprint(blueprint)
