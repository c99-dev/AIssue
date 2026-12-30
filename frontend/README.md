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
| `src/pages` | 경로마다 하나씩 있는 화면. 첫 화면에서 쓰지 않는 화면은 필요할 때 내려받습니다. |
| `src/components` | 화면 조각. `layout`(틀과 메뉴), `issue`, `repository`, `usage`, `ui`(버튼 같은 기본 요소)로 나눕니다. |
| `src/contexts` | 여러 화면이 함께 쓰는 로그인 상태 |
| `src/hooks` | context 사용, 데이터 조회, 이어 불러오기 |
| `src/services` | API 호출 |
| `src/lib` | 주소 해석, 날짜 표시처럼 화면과 무관한 함수 |

- access token은 메모리에만 두고, 만료되면 한 번 갱신한 뒤 요청을 다시 보냅니다.
- 분석과 답변은 응답을 한 줄씩 읽어 진행하는 대로 보여 줍니다. 다른 탭을 열어도 이어집니다.
- 테마는 고르기 전에는 기기 설정을 따릅니다. 화면이 깜빡이지 않게 `public/theme.js`가 그리기 전에 정하고, 색은 `src/index.css`의 변수만 씁니다.
- 첫 화면은 사진 대신 실제 분석 결과를 서비스의 부품으로 그립니다. 내용은 `src/components/home/example-issue.js`에 있습니다.
- 이슈와 AI 답변은 외부에서 온 마크다운이라 HTML을 정화한 뒤 표시합니다.
