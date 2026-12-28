FROM python:3.13-slim
# 분석할 저장소를 내려받을 때 git을 쓴다.
RUN apt-get update \
    && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY run.py .
COPY app app
RUN useradd --create-home app && install -d -o app /data
USER app
ENV DATA_DIR=/data PYTHONUNBUFFERED=1
EXPOSE 3002
# 내려받은 코드를 메모리에 두고 함께 쓰므로 worker는 하나만 쓴다.
CMD ["gunicorn", "--bind=0.0.0.0:3002", "--workers=1", "--threads=8", "--timeout=180", "--graceful-timeout=170", "run:app"]
