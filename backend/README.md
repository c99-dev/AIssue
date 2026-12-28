# AIssue API 서버

로그인, 저장소와 이슈 데이터, 사용 한도, 알림을 맡는 Express 서버입니다. 코드 분석은 [`ai-server`](../ai-server)에 요청합니다.

## 실행

Node.js 22.18 이상과 MySQL 8.4가 필요합니다.

```bash
npm install
cp .env.example .env   # 값을 채운다
npm run db:setup       # 테이블과 라이선스 설명을 넣는다
npm run dev            # http://localhost:3001
```

GitHub 로그인을 쓰려면 [OAuth App](https://github.com/settings/developers)을 만들고 콜백 주소를 `http://localhost:3000/oauth/callback`으로 등록합니다.

```bash
npm run lint
npm test
npm run usage:reset -- <GitHub 사용자 이름>   # 사용 횟수 초기화
```

테스트는 실제 MySQL과 HTTP로 실행하고 GitHub와 분석 서버만 대역으로 바꿉니다. 처음 실행하면 임시 MySQL을 내려받습니다. 이미 있는 MySQL을 쓰려면 `TEST_MYSQL_HOST`를 지정합니다. 이때 `aissue_test` 데이터베이스를 지우고 새로 만듭니다.

## 구조

`routes → controllers → services → models` 순서로 호출합니다. 화면은 React가 그리므로 MVC의 View는 JSON 응답입니다.

| 폴더 | 내용 |
|---|---|
| `routes` | 주소와 필요한 권한 |
| `controllers` | 요청 값 검사와 응답. 업무 규칙과 SQL을 두지 않습니다. |
| `services` | 업무 규칙. 분석 흐름, 사용 한도, 알림 |
| `models` | SQL. 결과를 화면에 쓰는 이름으로 바꿔 돌려줍니다. |
| `clients` | GitHub와 분석 서버 호출 |
| `middlewares` | 인증, 요청 제한, 오류 응답 |
| `database/migrations` | 번호 순서대로 한 번씩 실행하는 테이블 구조 변경 |

성공 응답은 `{ data }`이고 돌려줄 내용이 없으면 204입니다. 오류 응답은 `{ message, errorType }`입니다. 챗봇 답변만 쓰는 대로 보여 주려고 한 줄에 JSON 하나씩 나눠 보냅니다.

## 알아 둘 점

- **로그인**: access token은 15분, refresh token은 7일입니다. refresh token과 GitHub 토큰은 스크립트가 읽을 수 없는 쿠키에 두고, DB에는 refresh token의 해시만 저장합니다.
- **분석 결과**: 분석 서버의 콜백으로 받고, 콜백이 오지 않으면 화면이 상태를 물을 때 분석 서버에 확인합니다. `/internal`은 토큰이 있어야 하며 운영에서는 외부에 열지 않습니다.
- **사용 한도**: 계정마다 저장소 분석 1회, 이슈 분석 3회, 질문 5회이며 다시 채워지지 않습니다. 서비스 전체의 하루 한도도 있습니다. 실패하면 횟수를 돌려주고, 이미 분석된 저장소와 이슈는 세지 않습니다. 계정을 지우고 다시 가입해도 초기화되지 않게 GitHub 사용자 번호로 셉니다. 기본값은 [`config.js`](config.js)에 있습니다.
- **운영자**: `OWNER_GITHUB_ID`로 정한 사용자는 횟수와 저장소 크기 제한을 받지 않고, 이미 분석한 저장소를 최신 커밋으로 다시 분석할 수 있습니다. `/admin`은 운영자만 부를 수 있고, AI 사용량을 보거나 이슈 분석을 예시로 공개합니다. 공개한 예시는 `/examples`에서 로그인 없이 볼 수 있습니다.
- **챗봇**: 화면을 닫아도 답변을 끝까지 받아 저장합니다. 도중에 실패하면 저장하지 않고 횟수도 돌려줍니다.
- **AI 호출 순서**: README 요약과 설명 번역은 인덱싱에 성공한 뒤에 합니다. 거부하거나 실패한 저장소에는 비용이 들지 않습니다.
- **메일 알림**: `SERVICE_MAIL`과 `SERVICE_PASSWORD`가 모두 있을 때만 켜집니다.

## 남은 한계

- 사용자마다 refresh token을 하나만 저장해 다른 기기에서 로그인하면 이전 기기의 로그인이 풀립니다.
- 이슈는 저장소마다 최신 열린 이슈 500개까지 가져옵니다.
- 라이선스 설명은 2025년에 만든 자료라 모두 검수하지 못했습니다. 법적 판단에는 원문을 확인해야 합니다.
- 2025년에 있던 Toss 결제와 Pro 플랜은 뺐습니다. 서버가 승인을 확인하지 않았고, 포트폴리오로 공개하는 지금은 필요하지 않습니다.
