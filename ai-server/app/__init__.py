import logging

from flask import Flask

from .api import register_api
from .container import Services, build_services
from .core.config import Config
from .core.security import require_internal_token


def create_app(config: Config | None = None, services: Services | None = None) -> Flask:
    config = config or Config.from_env()
    logging.basicConfig(
        level=config.log_level,
        format="%(asctime)s %(levelname)s %(name)s - %(message)s",
    )
    # 외부 API를 부를 때마다 남는 기록은 줄인다.
    for name in ("google_genai", "httpx", "httpx2"):
        logging.getLogger(name).setLevel(logging.WARNING)

    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = 1024 * 1024
    require_internal_token(app, config)

    services = services or build_services(config)
    app.extensions["services"] = services
    register_api(app, config)

    @app.get("/healthz")
    def healthz():
        return {"status": "ok", "ai_configured": services.gemini.is_configured}

    services.indexing.resume()
    return app
