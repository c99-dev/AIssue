# AIssue

GitHub 저장소를 분석해 **이슈와 관련된 코드를 찾고 해결 방향을 제안하는** 웹서비스입니다. 처음 보는 오픈소스에 기여하려는 사람이 코드의 어디부터 봐야 하는지 알 수 있게 돕습니다.

2025년 4~6월에 Mai-Nova 팀이 교육 과정 프로젝트로 만들었고, 2026년 12월에 [c99-dev](https://github.com/c99-dev)가 세 저장소를 하나로 합치고 구조와 검색 방식을 다시 고쳤습니다.

## 하는 일

1. GitHub로 로그인하고 공개 저장소 주소를 넣으면 코드를 받아 검색 인덱스를 만듭니다.
2. 이슈를 고르면 관련 코드를 찾아 요약, 관련 파일, 수정 방향을 보여 줍니다.
3. 저장소에 대해 물으면 코드와 문서를 검색해 근거 파일과 함께 답합니다.

## 구조

```mermaid
flowchart LR
    U[브라우저] --> W[React]
    W -->|/api| E[Express]
    E <--> D[(MySQL)]
    E --> G[GitHub API]
    E -->|분석 요청| F[Flask]
    F -->|완료·실패 콜백| E
    F --> R[GitHub 저장소 복제]
    F --> M[Gemini API]
    F <--> V[(FAISS 인덱스 · SQLite 작업 상태)]
```

| 폴더 | 역할 |
|---|---|
| [`frontend/`](frontend) | React 화면 |
| [`backend/`](backend) | 로그인, 저장소·이슈 데이터, 사용 한도, 알림 |
| [`ai-server/`](ai-server) | 저장소 인덱싱, 코드 검색, 이슈 분석, 질의응답 |
| [`deploy/`](deploy) | Docker Compose와 서버 배포 |

웹 기능은 Express가, 오래 걸리는 분석은 Flask가 맡습니다. Flask는 밖에서 접근할 수 없고 Express와 토큰으로 서로를 확인합니다.

## 주요 결정

- **벡터와 키워드 검색을 함께 씁니다.** 이슈에는 함수명과 오류 이름이 그대로 적히는 경우가 많습니다. 의미로 찾는 임베딩 검색과 식별자로 찾는 BM25 검색의 순위를 RRF로 합칩니다. 효과는 [실제 이슈 116건](ai-server/README.md#검색-평가)으로 잽니다.
- **작업 상태를 파일에 저장합니다.** 인덱싱 상태를 SQLite에 두어 서버가 꺼졌다 켜져도 멈춘 작업을 이어서 하고, 실패한 저장소도 다시 요청할 수 있습니다.
- **바뀐 코드만 다시 임베딩합니다.** 새 커밋이 있을 때만 인덱스를 갱신하고, 내용이 같은 조각은 이전 임베딩을 씁니다.
- **낯선 저장소를 안전하게 받습니다.** 주소는 GitHub 공개 저장소만 허용하고 크기와 시간을 제한합니다. 심볼릭 링크, 훅, 하위 모듈은 끕니다.
- **AI 비용에 상한을 둡니다.** 사용자별 한도와 서비스 전체의 하루 한도를 DB에서 세고, 분석에 실패하면 사용량을 돌려줍니다.

## 실행

Docker가 있으면 한 번에 실행할 수 있습니다. 필요한 값은 [`deploy/.env.example`](deploy/.env.example)에 있습니다.

```bash
cd deploy
cp .env.example .env
docker compose up --build
```

개발할 때는 각 폴더의 README를 따라 따로 실행합니다. 배포 방법은 [`deploy/README.md`](deploy/README.md)에 있습니다.

## 기록과 팀

Mai-Nova는 최성호(c99-dev), 민유진(gnxm37), 김지은(Pracrobo), 나상현(Soberanalysts)이 함께한 팀입니다. 2025년에 최성호는 Flask의 인덱싱·검색과 Express의 저장소·이슈·AI 연동, 배포를 맡았고, 민유진은 로그인·JWT 인증·결제·챗봇을, 김지은은 분석 완료 알림과 DB 설계를 맡았습니다.

- 세 저장소의 커밋은 작성자와 날짜, 해시를 바꾸지 않고 합쳤습니다. 2025년 코드와 작업 과정은 커밋 기록에서 볼 수 있습니다.
- 2025년 커밋 메시지의 `#41` 같은 번호는 합치기 전 저장소의 PR 번호입니다.
- 회의록과 발표 자료: [AIssue-Meeting-Minutes](https://github.com/c99-dev/AIssue-Meeting-Minutes), [AIssue-Team-Profile](https://github.com/c99-dev/AIssue-Team-Profile), [시연 영상(2025년)](https://www.youtube.com/watch?v=ps95XQiVXHI)

`backend/`는 [Apache License 2.0](backend/LICENSE)을 따릅니다.
