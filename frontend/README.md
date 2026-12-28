# AIssue 화면

React 19, Vite, Tailwind CSS로 만든 화면입니다.

## 실행

Node.js 22.18 이상이 필요합니다.

```bash
npm install
npm run dev   # http://localhost:3000
```

`/api` 요청은 `http://localhost:3001`의 [API 서버](../backend)로 넘깁니다. 운영에서는 [`nginx.conf`](nginx.conf)가 같은 일을 하므로 화면에는 서버 주소 설정이 없습니다.

```bash
npm run lint
npm test
npm run build
```

## 구조

| 폴더 | 내용 |
|---|---|
| `src/pages` | 경로마다 하나씩 있는 화면. 로그인 뒤의 화면은 필요할 때 내려받습니다. |
| `src/components` | 저장소·이슈 화면 조각과 공통 UI |
| `src/services` | API 호출 |
| `src/hooks` | 로그인 상태, 데이터 조회, 알림, 테마 |

- access token은 메모리에만 두고, 만료되면 한 번 갱신한 뒤 요청을 다시 보냅니다.
- 이슈와 AI 답변은 외부에서 온 마크다운이라 HTML을 정화한 뒤 표시합니다.
