import os

from dotenv import load_dotenv

load_dotenv()

from app import create_app  # noqa: E402 - 환경 변수를 먼저 읽어야 한다

app = create_app()

if __name__ == "__main__":
    app.run(
        host=os.getenv("FLASK_HOST", "127.0.0.1"),
        port=int(os.getenv("FLASK_PORT", "3002")),
    )
