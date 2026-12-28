"""서버 사이 호출 인증"""

import hmac

from flask import Flask, request

from .config import Config
from .exceptions import ConfigurationError
from .response_utils import error_response

TOKEN_HEADER = "X-Internal-Token"
_PUBLIC_PATHS = ("/healthz",)
_DOCS_PATHS = ("/docs/", "/swagger.json", "/swaggerui/")


def require_internal_token(app: Flask, config: Config) -> None:
    """Express만 호출할 수 있게 모든 API에 공유 토큰을 요구한다."""
    if not config.internal_api_token:
        raise ConfigurationError("INTERNAL_API_TOKEN 환경 변수가 필요합니다.")

    public = _PUBLIC_PATHS + (_DOCS_PATHS if config.enable_api_docs else ())
    expected = config.internal_api_token.encode()

    @app.before_request
    def check_token():
        if request.path.startswith(public):
            return None
        given = request.headers.get(TOKEN_HEADER, "").encode()
        if hmac.compare_digest(given, expected):
            return None
        return error_response("인증이 필요합니다.", "UNAUTHORIZED", 401)
