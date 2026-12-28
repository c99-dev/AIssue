# AIssue 분석 서버

저장소를 인덱싱하고, 이슈와 관련된 코드를 찾아 Gemini로 분석하는 Flask 서버입니다. Express만 호출하며, 상태 확인(`/healthz`)을 뺀 모든 요청에 `X-Internal-Token`이 필요합니다.

## 실행

Python 3.13과 Git이 필요합니다.

```bash
python -m venv .venv
.venv/Scripts/activate          # macOS·Linux는 source .venv/bin/activate
pip install -r requirements-dev.txt
python run.py                   # http://localhost:3002
```

환경 변수는 `.env` 파일로 줄 수 있습니다.

| 이름 | 설명 |
|---|---|
| `INTERNAL_API_TOKEN` | Express와 같은 값(필수) |
| `GEMINI_API_KEY` | Gemini API 키 |
| `ANALYSIS_CALLBACK_URL` | 완료를 알릴 주소. 기본값은 `http://localhost:3001/internal/analysis-complete` |
| `GITHUB_TOKEN` | 공개 정보 조회용(선택). 없으면 시간당 60번으로 제한됩니다. |
| `GEMINI_LLM_MODEL`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_EMBEDDING_DIMENSION` | 모델 |
| `SEARCH_MODE` | `hybrid`(기본) 또는 `vector` |
| `MAX_CHUNKS`, `MAX_SOURCE_MB` | 서버를 보호하는 상한. 사용자별 크기 제한은 Express가 요청마다 보냅니다. |
| `DATA_DIR` | 인덱스와 작업 상태를 둘 폴더. 기본값은 `data/` |
| `ENABLE_API_DOCS` | `true`면 `/docs`에서 API 문서를 볼 수 있습니다. |

```bash
ruff check . && ruff format --check . && pytest
```

테스트는 GitHub와 Gemini를 대역으로 바꿔 네트워크 없이 실행합니다.

## 처리 과정

**인덱싱**: 저장소 확인 → 최신 커밋 복제 → 크기 확인과 분할 → 임베딩 → FAISS 인덱스 저장 → Express에 콜백

- 요청은 바로 응답하고 작업은 백그라운드에서 하나씩 처리합니다. 상태는 SQLite에 저장합니다.
- 서버가 꺼져 멈춘 작업은 다시 켤 때 이어서 하고, 세 번 멈추면 실패로 끝냅니다. 콜백이 실패해도 Express가 상태를 조회해 결과를 맞춥니다.
- 인덱스에는 모델, 차원, 커밋을 함께 적습니다. 설정이 바뀌면 이전 인덱스를 쓰지 않습니다.

- 테스트, 예제, 문서에 든 코드는 임베딩하지 않고 키워드로만 찾습니다. 내용이 그대로인 조각의 임베딩과 README 요약은 다시 씁니다.

**이슈 분석**: 이슈로 영어 검색 문장 만들기 → 코드 검색 → 상위 코드와 이슈로 요약·원인·수정 방향 작성

- 의미 검색에는 만든 문장을, 키워드 검색에는 이슈 원문까지 씁니다. 키워드 검색은 `getUserName`과 `get_user_name`을 단어로 나눠 비교합니다.
- 이슈와 코드는 외부에서 온 글이라 프롬프트에서 자료로만 다루게 구분합니다. 결과의 코드와 링크는 모델이 쓴 것이 아니라 검색한 원본입니다.

## 모델과 비용

2026년 12월 28일에 확인한 [가격](https://aistudio.google.com/docs/pricing)입니다.

| 용도 | 모델 | 고른 이유 | 100만 토큰당 |
|---|---|---|---|
| 글 생성 | `gemini-3.5-flash-lite` | 종료 예정이 없는 정식 모델 중 저렴함 | 입력 $0.30, 출력 $2.50 |
| 임베딩 | `gemini-embedding-2` | 종료된 `text-embedding-004`를 대신하는 정식 모델 | $0.20 |

저장소 하나를 임베딩하는 비용은 requests 약 $0.01, axios 약 $0.02, click 약 $0.03으로 예상합니다. 모든 코드를 임베딩할 때보다 평가한 여섯 저장소 합계로 68% 적습니다. 토큰 하나를 3.4자로 잡고 계산한 값이며 실제 청구액이 아닙니다.

## 검색 평가

이슈 내용으로 검색했을 때 **실제로 고친 파일**이 상위에 나오는지 잽니다.

- 문항: click, httpx, requests, axios, express, gin에서 이슈와 그 이슈를 고친 PR 116쌍. 사람이 고르지 않고 [정해 둔 규칙](evaluation/build_dataset.py)으로 최근 PR부터 뽑았습니다.
- 검색 대상: PR이 고치기 **전** 커밋의 코드
- 지표: 상위 10개 조각에 나온 파일 중 1·3·5번째 안에 고친 파일이 하나라도 있는 비율

| 방식 | 1위 | 3위 안 | 5위 안 | MRR |
|---|---|---|---|---|
| 2025년 방식(벡터, 코드만) | 36.2% | 61.2% | 72.4% | 0.506 |
| 새 벡터 검색 | 48.3% | 75.9% | 81.9% | 0.624 |
| 키워드(BM25) | 51.7% | 71.6% | 82.8% | 0.638 |
| **혼합 검색** | **53.4%** | **85.3%** | **90.5%** | **0.693** |
| 혼합 검색에서 테스트·예제 임베딩을 뺌(서비스에 쓰는 방식) | 75.0% | 91.4% | 94.0% | 0.833 |

2026-12-28에 `gemini-embedding-2`(768차원)와 `gemini-3.5-flash-lite`로 쟀고, 문항별 순위는 [results.json](evaluation/results.json)에 있습니다.

- 혼합 검색은 3위 안에 든 문항이 2025년 방식보다 31건 늘고 3건 줄었습니다. 벡터만 쓸 때와 비교하면 15건 늘고 4건 줄었습니다.
- 1위만 보면 벡터, 키워드, 혼합의 차이가 작습니다. 혼합 검색은 관련 파일 여러 개를 함께 보여 줄 때 효과가 있습니다.
- 마지막 줄은 비용을 줄이려고 바꾼 방식입니다. 정답에 테스트와 예제가 없어 이 파일들의 순위를 낮추면 수치가 오르게 되어 있습니다. 검색이 그만큼 좋아졌다는 뜻이 아니라, 임베딩을 줄여도 1·3·5위 안에서 빠진 문항이 없었다는 근거로만 봅니다.
- 2025년에 쓰던 임베딩 모델은 종료되어, 분할과 검색 방식만 예전대로 되살리고 모델은 같은 것을 썼습니다. 따라서 모델 교체의 효과는 들어 있지 않습니다.

여섯 저장소 모두 크기가 작거나 중간이라 큰 저장소의 결과는 이보다 낮을 수 있습니다.

```bash
python -m evaluation.evaluate --modes keyword   # API 키 없이 측정
python -m evaluation.evaluate --estimate        # 새로 임베딩할 분량 확인
python -m evaluation.evaluate                   # 전체 비교(GitHub CLI와 Gemini 키 필요)
```

## 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다.
