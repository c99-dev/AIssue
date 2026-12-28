# 화면(React) PR 기록

2025년 `AIssue-FE-React` 저장소의 PR 63개입니다. 표기 방법은 [안내](README.md)에 있습니다.

| PR | 제목 | 작성자 | 날짜 | 결과 |
|---|---|---|---|---|
| [1](#pr-1) | Feature/next_migration | c99-dev | 2025-05-21 | 병합 |
| [2](#pr-2) | Feature/login | gnxm37 | 2025-05-22 | 병합 |
| [3](#pr-3) | Update .gitignore | c99-dev | 2025-05-22 | 병합 |
| [4](#pr-4) | feat: Add CODEOWNERS file | gnxm37 | 2025-05-22 | 병합 |
| [5](#pr-5) | feat: Introduce backend and frontend specific PR templates | gnxm37 | 2025-05-23 | 병합 |
| [6](#pr-6) | Delete .github/PULL_REQUEST_TEMPLATE directory | gnxm37 | 2025-05-23 | 병합 |
| [7](#pr-7) | feat: Create PULL_REQUEST_TEMPLATE.md | gnxm37 | 2025-05-23 | 병합 |
| [8](#pr-8) | Feature/issue | Soberanalysts | 2025-05-25 | 병합 |
| [9](#pr-9) | feat: GitHub 연동 해제 및 계정 삭제 기능 추가 (access_token 전달) | gnxm37 | 2025-05-26 | 병합 |
| [10](#pr-10) | 네비게이션 바 개선 및 다크 모드 지원 추가 | c99-dev | 2025-05-26 | 병합 |
| [11](#pr-11) | Create deploy.yml | c99-dev | 2025-05-26 | 병합 |
| [12](#pr-12) | 다크 모드 스타일 적용 및 Alert 컴포넌트 개선 | c99-dev | 2025-05-27 | 병합 |
| [13](#pr-13) | 네비게이션 바에서 로그인 버튼 제거 | c99-dev | 2025-05-27 | 병합 |
| [14](#pr-14) | 프로필 페이지 다크 모드 스타일 수정 | c99-dev | 2025-05-27 | 병합 |
| [15](#pr-15) | 저장소 목록 로드 및 삭제 기능 추가 | c99-dev | 2025-05-27 | 병합 |
| [16](#pr-16) | feat: 환경 변수 파일 추가 및 API_BASE_URL 수정 | c99-dev | 2025-05-27 | 병합 |
| [17](#pr-17) | feat: .env.example 파일 삭제 | c99-dev | 2025-05-27 | 병합 |
| [18](#pr-18) | Update deploy.yml | c99-dev | 2025-05-28 | 병합 |
| [19](#pr-19) | GitHub 인증 및 로그아웃 기능 개선 | c99-dev | 2025-05-28 | 병합 |
| [20](#pr-20) | Feature/payment | gnxm37 | 2025-05-29 | 병합 |
| [21](#pr-21) | Update deploy.yml | gnxm37 | 2025-05-29 | 병합 |
| [22](#pr-22) | Update CODEOWNERS | gnxm37 | 2025-05-29 | 병합 |
| [23](#pr-23) | feat: 연동 해제, 계정 삭제, 로그아웃에 새로고침 적용하여 중간 화면 노출 방지 | gnxm37 | 2025-05-31 | 닫음 |
| [24](#pr-24) | feat: .prettierignore 및 .prettierrc 파일 추가 | c99-dev | 2025-05-31 | 병합 |
| [25](#pr-25) | Feature/cookie | gnxm37 | 2025-06-01 | 병합 |
| [26](#pr-26) | Feature/refresh token handling | gnxm37 | 2025-06-01 | 병합 |
| [27](#pr-27) | 저장소 분석 기능 및 상태 조회 추가 | c99-dev | 2025-06-02 | 병합 |
| [28](#pr-28) | fix: Apply ESLint auto-fix | gnxm37 | 2025-06-02 | 병합 |
| [29](#pr-29) | Feature/refresh token handling | gnxm37 | 2025-06-03 | 병합 |
| [30](#pr-30) | feat: 저장소 분석하기 버튼 텍스트 수정 및 카드 레이아웃 조정 | c99-dev | 2025-06-03 | 병합 |
| [31](#pr-31) | feat: 대시보드 페이지에서 분석 중인 저장소 상태 확인 로직을 useCallback으로 최적화하고, 관련된 useEffect 훅을 업데이트하여 의존성 관리 개선 | c99-dev | 2025-06-03 | 병합 |
| [32](#pr-32) | Feature/UI enhancements | gnxm37 | 2025-06-04 | 병합 |
| [33](#pr-33) | feat: 서비스 약관, 개인정보 처리방침, 쿠키 정책 페이지 추가 및 페이지 로드 시 최상단으로 스크롤 기능 추가 | c99-dev | 2025-06-04 | 병합 |
| [34](#pr-34) | Feature/chatbot | gnxm37 | 2025-06-08 | 병합 |
| [35](#pr-35) | feature: 알림 localstorage 저장 및 토글 상태랑 동기화 구현 | Pracrobo | 2025-06-07 | 병합 |
| [36](#pr-36) | fix: 저장소 크기 제한을 3MB에서 5MB로 변경 | c99-dev | 2025-06-05 | 병합 |
| [37](#pr-37) | fix: SSE 알림 스트림 URL을 환경에 따라 자동 적용되도록 api.js의 API_BASE_URL 사용 | gnxm37 | 2025-06-08 | 병합 |
| [38](#pr-38) | fix: withCredentials:false | gnxm37 | 2025-06-08 | 병합 |
| [39](#pr-39) | feat: SSE 알림 연결 및 권한 체크 로직 개선, 로그 추가 | gnxm37 | 2025-06-08 | 병합 |
| [40](#pr-40) | feat: 불필요한 알림 관련 console.log 제거 및 토글 시 연결 상태만 출력하도록 개선 | gnxm37 | 2025-06-10 | 병합 |
| [41](#pr-41) | 이슈 목록 및 상세 조회 기능 개선과 AI 분석 요청 추가 | c99-dev | 2025-06-09 | 병합 |
| [42](#pr-42) | refactor: useParams에서 id 대신 repoId 직접 사용으로 코드 간소화 | c99-dev | 2025-06-09 | 병합 |
| [43](#pr-43) | 라이선스 정보 로직 간소화 및 API 응답 기반으로 변경 | c99-dev | 2025-06-10 | 병합 |
| [44](#pr-44) | feat: 정책 페이지 UI 일관성 개선 및 카드형 레이아웃 적용 | gnxm37 | 2025-06-10 | 병합 |
| [45](#pr-45) | Feature/chatbot | gnxm37 | 2025-06-11 | 병합 |
| [46](#pr-46) | Feature/chatbot | gnxm37 | 2025-06-11 | 병합 |
| [47](#pr-47) | UI 개선 및 마크다운 렌더링 추가 | c99-dev | 2025-06-11 | 병합 |
| [48](#pr-48) | Feature/email-notification | Pracrobo | 2025-06-12 | 병합 |
| [49](#pr-49) | AI 분석 탭 UI 개선 및 상태 표시 로직 정리 | c99-dev | 2025-06-11 | 병합 |
| [50](#pr-50) | 저장소 크기 제한을 50MB로 증가 | c99-dev | 2025-06-11 | 병합 |
| [51](#pr-51) | Update deploy.yml | c99-dev | 2025-06-12 | 병합 |
| [54](#pr-54) | feat: 다크 및 라이트 모드에 따라 코드 하이라이팅 스타일 경로 수정 | c99-dev | 2025-06-12 | 병합 |
| [55](#pr-55) | 코드 스니펫에 언어 지정 및 마크다운 코드블록으로 렌더링 추가 | c99-dev | 2025-06-12 | 병합 |
| [56](#pr-56) | fix: dropdown 모드 변경시 창 변경 | Pracrobo | 2025-06-12 | 병합 |
| [57](#pr-57) | fix: email 알림 기능 상태 저장 여부 버그 개선 | Pracrobo | 2025-06-12 | 병합 |
| [60](#pr-60) | fix: 저장소 크기 제한을 50MB에서 30MB로 변경 | c99-dev | 2025-06-13 | 병합 |
| [61](#pr-61) | refactor: 이슈 페이지 AI 분석 결과 표시 로직 개선 및 상태 관리 최적화 | c99-dev | 2025-06-13 | 열림 |
| [62](#pr-62) | Feature/chatbot | gnxm37 | 2025-06-15 | 병합 |
| [63](#pr-63) | 라이선스 정보 및 제한 사항 업데이트 | c99-dev | 2025-06-15 | 병합 |
| [64](#pr-64) | Update README.md | gnxm37 | 2025-06-19 | 병합 |
| [65](#pr-65) | Update README.md | gnxm37 | 2025-06-19 | 병합 |
| [66](#pr-66) | Update README.md | gnxm37 | 2025-06-19 | 병합 |
| [67](#pr-67) | docs: Mai-Nova 이전에 맞춰 저장소 링크 갱신 | c99-dev | 2026-09-08 | 병합 |

<a id="pr-1"></a>

## 1. Feature/next_migration

c99-dev · 2025-05-21 작성 · 2025-05-21 병합 · 파일 46개 +3967 −25 · [커밋 d89b9d3](https://github.com/c99-dev/AIssue/commit/d89b9d36de42add633a1bca6774e9d001cce1c99)

<a id="pr-2"></a>

## 2. Feature/login

gnxm37 · 2025-05-22 작성 · 2025-05-22 병합 · 파일 10개 +189 −132 · [커밋 989111b](https://github.com/c99-dev/AIssue/commit/989111b1cfff4e946e641d19104270e80ec5c7af)

feat: Enable user login and logout

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-3"></a>

## 3. Update .gitignore

c99-dev · 2025-05-22 작성 · 2025-05-22 병합 · 파일 1개 +17 −1 · [커밋 012ba32](https://github.com/c99-dev/AIssue/commit/012ba32ea4ddaf0950661890b7a543f2abb973db)

**리뷰**

- **gnxm37** 승인

<a id="pr-4"></a>

## 4. feat: Add CODEOWNERS file

gnxm37 · 2025-05-22 작성 · 2025-05-22 병합 · 파일 1개 +2 −0 · [커밋 59f4cf5](https://github.com/c99-dev/AIssue/commit/59f4cf5809c0281c8a904f205977911819c5baa9)

CODEOWNERS 파일 추가

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-5"></a>

## 5. feat: Introduce backend and frontend specific PR templates

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +34 −0 · [커밋 1c99de9](https://github.com/c99-dev/AIssue/commit/1c99de9eb859a9f1560f829d17374d00dde9818c)

백엔드와 프론트엔드 개발을 위한 별도의 PR 템플릿을 설정
GitHub Flow에 따른 상세한 PR 내용 작성을 지원하기 위함

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-6"></a>

## 6. Delete .github/PULL_REQUEST_TEMPLATE directory

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +0 −34 · [커밋 6914e34](https://github.com/c99-dev/AIssue/commit/6914e34eeeff8755ec1d1bd0c6af03b6cc87fc8a)

**리뷰**

- **Pracrobo** 승인

<a id="pr-7"></a>

## 7. feat: Create PULL_REQUEST_TEMPLATE.md

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +29 −0 · [커밋 c773efc](https://github.com/c99-dev/AIssue/commit/c773efc24b65ce3dcefaa74d6b686aa839a2a65e)

**리뷰**

- **Pracrobo** 승인

<a id="pr-8"></a>

## 8. Feature/issue

Soberanalysts · 2025-05-25 작성 · 2025-05-25 병합 · 파일 39개 +1634 −844 · [커밋 31e32d5](https://github.com/c99-dev/AIssue/commit/31e32d5bca587a31bb28cd494f96263f44eb3346)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 기존 프론트엔드 부분의 버그 밎 디자인 개선 코드입니다.
- 주요 버그 수정사항은 sidebar 클릭시 랜더링, 이슈목록 정렬관련 입니다.
- 디자인 수정사항은 메인, 저장소 페이지의 이미지 부분 및 저장소 추가 컴포넌트(Card) 부분 입니다.

**🖥️ Frontend 작업 내용**

- [x] sidebar 접고 텍스트 랜더링 글리치 수정
- [x] sidebar 펴진후 텍스트 랜더링 글리치 수정
- [x] 이슈 페이지 모든이슈탭 정렬 안되는 버그 수정
- [x] 최근 본 이슈 탭 Card 컴포넌트 디자인수정(mock데이터 변경)
- [x] 저장소 추가 컴포넌트 디자인 변경

**리뷰**

- **c99-dev**: LGTM!

**코드 의견**

- `src/pages/HomePage.jsx:112` **c99-dev**: 필요 없는 주석을 지워주세요

  > Copilot: [nitpick] Remove commented-out image source code if it is no longer needed to keep the codebase clean and maintainable.
  > ```suggestion
  >
  > ```

- `src/components/sidebar.jsx:12` **c99-dev**: 여기 주석도 삭제해주세요
- `src/pages/HomePage.jsx:148` **c99-dev**: 파일명에 띄어쓰기는 쓰지 말아주세요
- `src/components/sidebar.jsx:7` **c99-dev**: 세미콜론을 모두 붙여주세요

  > Copilot: [nitpick] Mixed semicolon usage detected; align with the project's style guide by either removing or consistently applying semicolons across the file.
  > ```suggestion
  > import { useState } from "react";
  > import { Link, useLocation } from "react-router-dom";
  > import { Button } from "./ui/button";
  > import { ScrollText, LayoutDashboard, Settings, User, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
  > import { useMobile } from "../hooks/use-mobile";
  > ```

- `src/pages/IssuesPage.jsx:55` **c99-dev**: 랜더링시 계속해서 정렬하는 것을 피하기 위해 useMemo를 사용해주세요!

  > Copilot: Consider memoizing the sorted list with `useMemo` to avoid re-sorting on every render, e.g., `const sortedAllIssues = useMemo(() => sortIssues(filteredIssues), [filteredIssues])`.
  > ```suggestion
  >   const sortedAllIssues = useMemo(() => sortIssues(filteredIssues), [filteredIssues])
  > ```

<a id="pr-9"></a>

## 9. feat: GitHub 연동 해제 및 계정 삭제 기능 추가 (access_token 전달)

gnxm37 · 2025-05-25 작성 · 2025-05-26 병합 · 파일 6개 +148 −62 · [커밋 7238d93](https://github.com/c99-dev/AIssue/commit/7238d9339b7fad5dad01d997357023b845f94fde)

**🧐 어떤 PR인가요? (What's in this PR?)**

- GitHub 연동 해제 버튼 로직 개선
- 계정 데이터 삭제 기능

**🖥️ Frontend 작업 내용**

- [x] SettingsPage에서 연동 해제 및 계정 삭제 fetch 로직 개선
- [x] 연동 해제/계정 삭제 후 localStorage 정리 및 페이지 이동 처리
- [x] 관련 UI 안내 및 예외 처리 메시지 추가

**리뷰**

- **c99-dev** 수정 요청
- **c99-dev** 승인: LGTM!

**코드 의견**

- `src/pages/SettingsPage.jsx:177` **c99-dev**: access_token도 지워야겠네요 확인해주세요!

  > Copilot: The account deletion flow removes token, username, email, and avatar_url from localStorage but does not remove the stored GitHub access token. Consider adding localStorage.removeItem("access_token") to fully clear authentication data.
  > ```suggestion
  >                   localStorage.removeItem("token");
  >                   localStorage.removeItem("access_token");
  > ```

- `src/pages/SettingsPage.jsx:156` **c99-dev**: Button 요소 안에 너무 많은 내용이 있는 것 같아요 onClick 안에 있는 내용을 함수로 리팩토링해주세요
- `src/pages/OAuthCallback.jsx:16` **c99-dev**: access_token이 있는데 다른 token을 localhost에 저장하고 값을 "token"으로 하는 게 부자연스러운 것 같아요 확인하시고 검토해주세요
- `src/pages/SettingsPage.jsx:52` **c99-dev**: 이 부분은 적용해야 될 것 같습니다. react를 사용하기 때문에 전체 새로고침 시 생각하지 못한 결과가 나올 수 있어요.

  > Copilot: Using `window.location.href` triggers a full page reload. Consider using React Router's `useNavigate` to perform a client-side redirect and preserve SPA behavior.
  > ```suggestion
  >     navigate("/");
  > ```

- `src/pages/OAuthCallback.jsx:17` **c99-dev**: 로그인 시 무조건 적인 json을 가져오는 게 아닌, 실패시 처리를 추가하는 것도 좋을 것 같습니다

  > Copilot: You should check `res.ok` before parsing JSON to handle HTTP errors explicitly. For non-OK responses, call `navigate("/login")` or show an error message instead of blindly calling `res.json()`.
  > ```suggestion
  >             .then(res => {
  >               if (!res.ok) {
  >                 navigate("/login", { replace: true });
  >                 throw new Error("HTTP error: " + res.status);
  >               }
  >               return res.json();
  >             })
  > ```

- `src/pages/SettingsPage.jsx:20` **c99-dev**: 재사용을 위해 utils로 따로 분리하는 것을 검토해주세요 꼭 적용하지 않아도 됩니다

  > Copilot: Extract `removeAuthStorage` into a shared `utils/auth.js` (or similar) so it can be reused across pages/components without duplicating the cleanup logic.

- `src/pages/SettingsPage.jsx:79` **c99-dev**: "Unknown error"를 한국어로 작성해주세요 다른 에러는 모두 한국어입니다

<a id="pr-10"></a>

## 10. 네비게이션 바 개선 및 다크 모드 지원 추가

c99-dev · 2025-05-26 작성 · 2025-05-26 병합 · 파일 39개 +1920 −1173 · [커밋 3078ff6](https://github.com/c99-dev/AIssue/commit/3078ff64b429940769ab59e56f4d5f876f92eb98)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사용자 UI 개선을 위한 PR
- 랜딩 페이지 개선, 다크모드 개선, 페이지 이동 후 스크롤링, navbar & sidebar 개선, 쓸모 없는 파일 제거

**🖥️ Frontend 작업 내용**

- [x] nav에서 메뉴 클릭 시 해당 섹션으로 이동하도록 구현
- [x] 계정 삭제 버튼 제거
- [x] 네비게이션 바에 드롭다운 메뉴 추가
- [x] 테마 제공을 위한 컨텍스트 및 훅 추가
- [x] 코드 스타일을 리팩터링
- [x] 다크 모드 지원을 개선
- [x] 한국어 지원을 위한 HTML 언어 설정 변경
- [x] 불필요한 파일 삭제
- [x] 애니메이션 효과 추가 및 기존 애니메이션 수정
- [x] 개인정보 처리방침 및 서비스 이용약관 업데이트

<a id="pr-11"></a>

## 11. Create deploy.yml

c99-dev · 2025-05-26 작성 · 2025-05-26 병합 · 파일 1개 +50 −0 · [커밋 b978049](https://github.com/c99-dev/AIssue/commit/b978049a013f1d3b5987c12634f891f8afd8a6ea)

**🧐 어떤 PR인가요? (What's in this PR?)**

- main에 병합될 때 자동으로 server에 배포되도록 하는 github action workflow 설정입니다.

<a id="pr-12"></a>

## 12. 다크 모드 스타일 적용 및 Alert 컴포넌트 개선

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 1개 +7 −5 · [커밋 eb37bd8](https://github.com/c99-dev/AIssue/commit/eb37bd808f6dbab66421419d857b8541e6a0e892)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 다크모드 스타일 미적용된 부분 적용

**🖥️ Frontend 작업 내용**

- [x] Alert 컴포넌트의 스타일과 텍스트 색상을 개선하여 가독성을 향상시켰습니다.

<a id="pr-13"></a>

## 13. 네비게이션 바에서 로그인 버튼 제거

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 1개 +0 −8 · [커밋 26c3541](https://github.com/c99-dev/AIssue/commit/26c35414d894734adc1c336d83bee7da0836d8aa)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 네비게이션 바에서 로그인 버튼을 제거하여 사용자 인터페이스를 간소화함.

**🖥️ Frontend 작업 내용**

- [x] navbar에서 로그인 버튼 제거

<a id="pr-14"></a>

## 14. 프로필 페이지 다크 모드 스타일 수정

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 3개 +184 −81 · [커밋 f19196f](https://github.com/c99-dev/AIssue/commit/f19196f7eb98f75b1b3e3af37555a16ad3ae2316)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 프로필 페이지에서 다크 모드를 지원하기 위해 스타일을 수정

**🖥️ Frontend 작업 내용**

- [x] 프로필 페이지에서 다크 모드를 지원하기 위해 스타일을 수정

<a id="pr-15"></a>

## 15. 저장소 목록 로드 및 삭제 기능 추가

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 4개 +271 −11 · [커밋 d3ecf05](https://github.com/c99-dev/AIssue/commit/d3ecf05171b7e5d08fd7119a463200bab1a957c6)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사용자가 저장소 목록을 로드하고 삭제할 수 있는 기능을 추가
- 저장소 목록은 API를 통해 불러오며, 삭제 기능은 확인 후 실행
- 로딩 및 오류 처리도 포함

**🖥️ Frontend 작업 내용**

- [x] 사용자가 저장소 목록을 로드하고 삭제할 수 있는 기능을 추가
- [x] 저장소 목록은 API를 통해 불러오며, 삭제 기능은 확인 후 실행
- [x] 로딩 및 오류 처리도 포함

<a id="pr-16"></a>

## 16. feat: 환경 변수 파일 추가 및 API_BASE_URL 수정

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 2개 +4 −1 · [커밋 000ebfd](https://github.com/c99-dev/AIssue/commit/000ebfdddd38c9820f5485ca308654c1f6119c5b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 환경 변수 파일 추가 및 API_BASE_URL 수정

<a id="pr-17"></a>

## 17. feat: .env.example 파일 삭제

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 1개 +0 −1 · [커밋 a17a616](https://github.com/c99-dev/AIssue/commit/a17a616571a328db04f3470b35f98512ed6bf70c)

**🧐 어떤 PR인가요? (What's in this PR?)**

- .env.example 파일 삭제

<a id="pr-18"></a>

## 18. Update deploy.yml

c99-dev · 2025-05-28 작성 · 2025-05-28 병합 · 파일 1개 +4 −0 · [커밋 27ad4f6](https://github.com/c99-dev/AIssue/commit/27ad4f6ac3dca5e6afa07b88f706754186b0323b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- .env.production 생성하여 환경변수 주입

<a id="pr-19"></a>

## 19. GitHub 인증 및 로그아웃 기능 개선

c99-dev · 2025-05-28 작성 · 2025-05-28 병합 · 파일 8개 +120 −92 · [커밋 87844d1](https://github.com/c99-dev/AIssue/commit/87844d1945372f1415213e4dcafcf5a8bd0ed2fb)

**🧐 어떤 PR인가요? (What's in this PR?)**

- GitHub 인증 및 로그아웃 처리 방식을 개선
- 하고, 인증 정보 삭제 순서를 수정
- 새로운 API 경로를 사용하여 인증 및 로그아웃 기능을 통합

**🖥️ Frontend 작업 내용**

- [x] `api.js`에서 API_BASE_URL을 정의하고 export함
- [x] `authService.js`, `LoginPage.jsx`에서 API_BASE_URL을 사용하도록 추가
- [x]  여러 하드코딩돤 주소를 apiRequest를 사용하여 가져오도록 수정

<a id="pr-20"></a>

## 20. Feature/payment

gnxm37 · 2025-05-28 작성 · 2025-05-29 병합 · 파일 15개 +610 −344 · [커밋 73b403d](https://github.com/c99-dev/AIssue/commit/73b403d7a3c5533feed0c23a0fdcf88903d8bb93)

**🧐 어떤 PR인가요? (What's in this PR?)**

- Toss Payments 연동을 통한 Pro 플랜 결제 기능 구현
- 계정 정보와 구독 관리 UI 및 기능 추가
- ProfilePage UI/UX 개선

**🖥️ Frontend 작업 내용**

- [x] 사용자가 Pro 플랜을 결제할 수 있도록 Toss Payments 결제 연동 및 결제 요청/성공/실패 처리 UI 구현
- [x] 결제 성공/실패 시 리다이렉트 및 안내 처리
- [x] 사용자 이메일, GitHub 계정, 프로필 사진, 닉네임, 가입일, 최근 활동 등 계정 정보 표시
- [x] 현재 구독 플랜(무료/Pro) 상태, 만료일, 남은 기간 등 표시
구독 취소 및 재구독 기능 제공
- [x] 구독 플랜별 사용량(저장소 분석, AI 챗봇 메시지 등) 시각화
- [x] GitHub 계정 입력란에 아이콘 hover 효과 및 세로 구분선 추가
- [x] 전체적으로 주변 스타일과 자연스럽게 어울리도록 디자인 UI/UX 개선

<a id="pr-21"></a>

## 21. Update deploy.yml

gnxm37 · 2025-05-29 작성 · 2025-05-29 병합 · 파일 1개 +2 −1 · [커밋 b7637fe](https://github.com/c99-dev/AIssue/commit/b7637fef09fc9e70db4d61402114de70b55e363f)

**🧐 어떤 PR인가요? (What's in this PR?)**

- VITE_TOSS_CLIENT_KEY 배포 환경설정 완료

<a id="pr-22"></a>

## 22. Update CODEOWNERS

gnxm37 · 2025-05-29 작성 · 2025-05-29 병합 · 파일 1개 +1 −1 · [커밋 448c0c5](https://github.com/c99-dev/AIssue/commit/448c0c5ca4e474daffd3831c3f55f6fb573eb570)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 모든 파일 변경 시 지정된 사용자들에게 리뷰를 요청

<a id="pr-23"></a>

## 23. feat: 연동 해제, 계정 삭제, 로그아웃에 새로고침 적용하여 중간 화면 노출 방지

gnxm37 · 2025-05-29 작성 · 닫음 · 파일 6개 +78 −34

**🧐 어떤 PR인가요? (What's in this PR?)**

- GitHub 연동 해제, 계정 삭제, 로그아웃, OAuth 콜백 처리 시 새로고침(window.location.replace) 적용
- 라우터에서 로그인 상태에 따라 접근 가능한 경로를 명확히 분리

**🖥️ Frontend 작업 내용**

- [x] 로그인하지 않은 사용자는 홈(/), 로그인(/login), OAuth 콜백(/oauth/callback)만 접근 가능하도록 라우터 설정
- [x] 로그인한 사용자는 홈(/), 로그인(/login) 접근 불가, 내부 페이지만 접근 가능하도록 라우터 설정
- [x] 로그아웃, 연동 해제, 계정 삭제 시 토큰 삭제 후 window.location.replace('/')로 홈으로 이동
- [x] 중간에 불필요한 화면(대시보드 등) 노출 없이 자연스러운 UX 제공

**코드 의견**

- `src/App.jsx:25` **c99-dev**: true, false 만 가지는 변수는 보통 앞에 is를 많이 사용합니다
  예) isChecked , isInitialized
  flag 역할을 하는 변수명을 변경해보는 것은 어떨까요?
- `src/pages/OAuthCallback.jsx:29` **c99-dev**: githubAccessToken을 탈취당하게 될 경우 정~말 위험하기 때문에 보통 HTTP-Only 쿠키나 세션에 저장할 것 같아요
  아마 우리 서버 access token과 github 서버 access token을 혼동했을 때 개발했던 내용인 것 같은데, 수정해주세요ㅎㅎ..

<a id="pr-24"></a>

## 24. feat: .prettierignore 및 .prettierrc 파일 추가

c99-dev · 2025-05-31 작성 · 2025-05-31 병합 · 파일 2개 +30 −0 · [커밋 95000b9](https://github.com/c99-dev/AIssue/commit/95000b90eb4a23c0dfd426192fd705b95596a1c0)

**🧐 어떤 PR인가요? (What's in this PR?)**

- .prettierignore 및 .prettierrc 파일 추가

**리뷰**

- **gnxm37** 승인

<a id="pr-25"></a>

## 25. Feature/cookie

gnxm37 · 2025-05-31 작성 · 2025-06-01 병합 · 파일 10개 +427 −93 · [커밋 93d68d8](https://github.com/c99-dev/AIssue/commit/93d68d833147734bfe718c80428d225326ec8916)

**🧐 어떤 PR인가요? (What's in this PR?)**

- GitHub 로그아웃, 연동 해제, 계정 삭제 시 보안 강화
- 로그아웃/연동 해제/계정 데이터 삭제 안내 멘트 모달 추가 및 UI 개선
- 라우터에서 로그인 상태에 따라 접근 가능한 경로를 명확히 분리

**🖥️ Frontend 작업 내용**

- [x] 백엔드의 githubAccessToken 보안 강화 로직에 맞춰 프론트엔드 처리 방식 개선
- [x] 로그아웃과 연동 해제의 차이를 명확히 전달하기 위해 별도 모달 및 안내 멘트 개선
- [x] 모달 버튼 스타일, 간격, 내용 폰트 크기 등 UI 전반 개선
- [x] 로그인하지 않은 사용자는 홈(/), 로그인(/login), OAuth 콜백(/oauth/callback)만 접근 가능하도록 라우터 설정
- [x] 로그인한 사용자는 홈(/), 로그인(/login) 접근 불가, 내부 페이지만 접근 가능하도록 라우터 설정

**리뷰**

- **c99-dev** 승인

<a id="pr-26"></a>

## 26. Feature/refresh token handling

gnxm37 · 2025-06-01 작성 · 2025-06-01 병합 · 파일 14개 +220 −247 · [커밋 045d124](https://github.com/c99-dev/AIssue/commit/045d1242bb4e8e2034cf218401bf083996af4142)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 인증 및 보안 처리 방식 전면 개선: HttpOnly 쿠키 기반 토큰 관리로 보안 강화
- 로그아웃, 연동 해제, 계정 삭제 API의 역할 및 인증 흐름 명확화
- 모든 API 요청에서 accessToken 기반 인증 일관성 적용
- axios, fetch 등 혼합된 API 요청 방식을 apiRequest로 통일

**🖥️ Frontend 작업 내용**

- [x] githubAccessToken, refreshToken을 HttpOnly 쿠키로 관리하도록 로직 개선
- [x] accessToken 만료 시 /auth/token/refresh로 자동 갱신 및 재요청 처리
- [x] 로그아웃/연동 해제/계정 삭제 시 인증 흐름 및 UX 개선
- [x] Navbar 중복 렌더링 제거 및 로그인 상태 관리 개선
- [x] 모든 API 요청을 apiRequest 단일 방식으로 통일
- [x] 로그인/로그아웃 상태 변화 즉시 반영 및 내비게이션 동작 개선
- [x] 사이드바 하단 네비게이션 위·아래 간격 및 경계선 여백 통일

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-27"></a>

## 27. 저장소 분석 기능 및 상태 조회 추가

c99-dev · 2025-06-01 작성 · 2025-06-02 병합 · 파일 6개 +919 −255 · [커밋 b8e2028](https://github.com/c99-dev/AIssue/commit/b8e2028a51f9dc9cf39a67bcc107990e099f6772)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 기존 mock 데이터로 되어있던 부분 구현
- dashboard 페이지와, repository 페이지 일부 구현 완료

**🖥️ Frontend 작업 내용**

- [x] 저장소 분석 기능을 추가
- [x] 분석 진행 상태 및 오류 처리 로직을 개선
- [x] 저장소 상세 정보와 언어 정보를 로드하는 기능을 구현
- [x] 라이선스 정보도 추가

**리뷰**

- **Pracrobo** 승인

<a id="pr-28"></a>

## 28. fix: Apply ESLint auto-fix

gnxm37 · 2025-06-02 작성 · 2025-06-02 병합 · 파일 2개 +29 −40 · [커밋 102cbdd](https://github.com/c99-dev/AIssue/commit/102cbdda72aacaa9c2b6b66dda002b87da534bd3)

**🧐 어떤 PR인가요? (What's in this PR?)**

- ESLint 해결

**🖥️ Frontend 작업 내용**

- [x] Lint 검사 통과

**리뷰**

- **Pracrobo** 승인

<a id="pr-29"></a>

## 29. Feature/refresh token handling

gnxm37 · 2025-06-02 작성 · 2025-06-03 병합 · 파일 11개 +146 −125 · [커밋 46e5c2d](https://github.com/c99-dev/AIssue/commit/46e5c2d97ec556bdc7f7a7c89eb64e09ca9497e6)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 인증 만료(401) 및 DB에 유저 정보가 없을 때(404) 전역 자동 로그아웃 처리
- 기존 alert() 기반 인증 만료 안내 메시지 제거 및 UX 통일

**🖥️ Frontend 작업 내용**

- [x] apiRequest에서 401/404 발생 시 자동 로그아웃 및 홈(/) 이동 전역 처리
- [x] ProfilePage 등 개별 페이지의 중복 alert 및 window.location.replace('/') 코드 제거
- [x] 로그아웃, 연동해제, 계정 삭제 등에서 alert 사용 코드 삭제
- [x] 인증 만료/유저 없음 시 모든 페이지에서 일관된 자동 로그아웃 동작 보장
- [x] "자세히 알아보기" 버튼에 hover 시 커지는 효과 추가

**리뷰**

- **c99-dev** 승인

**코드 의견**

- `src/services/errorHandler.js:4` **gnxm37**: 프론트엔드에서 에러의 status(상태 코드)를 활용할 계획이 없으므로 handleError에서 status를 반환하지 않을 예정입니다.

  > Copilot: handleError omits the original error status, which may be needed by callers to differentiate failure types; consider including error.status in the returned object.

<a id="pr-30"></a>

## 30. feat: 저장소 분석하기 버튼 텍스트 수정 및 카드 레이아웃 조정

c99-dev · 2025-06-02 작성 · 2025-06-03 병합 · 파일 2개 +10 −10 · [커밋 bdcc151](https://github.com/c99-dev/AIssue/commit/bdcc151de8fd7233b28838e7a4a82d3d993951f4)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 분석하기 버튼 텍스트 수정 및 카드 레이아웃 조정

**🖥️ Frontend 작업 내용**

- [x] 저장소 or 즐겨찾기 저장소가 없는 경우 카드 마진 여백 추가
- [x] 대시보드가 없는 경우 카드 마진 여백 추가

**리뷰**

- **Pracrobo** 승인
- **Pracrobo**: 저도 dashboard 써야 해서 혹시 merge 지금 해도 될까요?
- **c99-dev**: > 저도 dashboard 써야 해서 혹시 merge 지금 해도 될까요?
  
  내용을 보시면, 아마 같은 파일, 같은 라인을 수정한 부분이 없어서 conflict 안날거예요
  단순히 같은 부분을 수정해서 나는 게 아니라, 내용을 보셔야 됩니다..!
  머지 할게요~

<a id="pr-31"></a>

## 31. feat: 대시보드 페이지에서 분석 중인 저장소 상태 확인 로직을 useCallback으로 최적화하고, 관련된 useEffect 훅을 업데이트하여 의존성 관리 개선

c99-dev · 2025-06-03 작성 · 2025-06-03 병합 · 파일 1개 +40 −35 · [커밋 09bfd9a](https://github.com/c99-dev/AIssue/commit/09bfd9a16bb05519904db424f83fd4319b8bfb99)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 대시보드 페이지에서 분석 중인 저장소 상태 확인 로직을 useCallback으로 최적화하고, 관련된 useEffect 훅을 업데이트하여 의존성 관리 개선

**리뷰**

- **gnxm37** 승인

<a id="pr-32"></a>

## 32. Feature/UI enhancements

gnxm37 · 2025-06-04 작성 · 2025-06-04 병합 · 파일 6개 +126 −52 · [커밋 9e23216](https://github.com/c99-dev/AIssue/commit/9e23216b121e15a8b87445fb74328de2dd0cb589)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사이드바 접힘 상태 localStorage 동기화로 새로고침 시에도 상태 유지
- 모달(Dialog) 라이트 모드 디자인 및 가독성 개선
- 계정 데이터 삭제 다이얼로그의 취소 버튼도 삭제 중 비활성화 처리

**🖥️ Frontend 작업 내용**

- [x] 사이드바 접힘(collapsed) 상태를 localStorage에 저장 및 불러오기 적용
- [x] 모달창 라이트 모드 배경, 글자색, 그림자 등 스타일 개선 및 가독성 향상
- [x] 계정 데이터 삭제 다이얼로그의 취소 버튼에 disabled 처리 추가 (삭제 중 회색 비활성화)

**리뷰**

- **c99-dev** 승인

<a id="pr-33"></a>

## 33. feat: 서비스 약관, 개인정보 처리방침, 쿠키 정책 페이지 추가 및 페이지 로드 시 최상단으로 스크롤 기능 추가

c99-dev · 2025-06-04 작성 · 2025-06-04 병합 · 파일 5개 +183 −206 · [커밋 7d4b041](https://github.com/c99-dev/AIssue/commit/7d4b0413e49cfcb6b042d1ca8cface1e1d3f7e67)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 서비스 약관, 개인정보 처리방침, 쿠키 정책 페이지가 동작하지 않는 문제 발생
- 이전에 로그인된 사용자만 접근 가능한 페이지를 설정할 때, 문제 발생하여 해결함

**🖥️ Frontend 작업 내용**

- [x] 서비스 약관, 개인정보 처리방침, 쿠키 정책 페이지 라우팅 추가
- [x] 페이지 로드 시 최상단으로 스크롤 기능 추가

**리뷰**

- **gnxm37** 승인

<a id="pr-34"></a>

## 34. Feature/chatbot

gnxm37 · 2025-06-05 작성 · 2025-06-08 병합 · 파일 30개 +703 −498 · [커밋 3479351](https://github.com/c99-dev/AIssue/commit/3479351daeac7c46921ac9b312cb3d8266c8c5e5)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 챗봇 기능 1차 구현 및 API/DB camelCase 네이밍 통일
- 프론트엔드에서 입력한 메시지를 DB에 저장하고, UI에 바로 반영하는 로직 구현

**🖥️ Frontend 작업 내용**

- [x] 챗봇 메시지 입력 시, 사용자의 입력값을 바로 UI에 표시
- [x] 입력 메시지를 챗봇 메시지 저장 API(POST)로 전송하여 DB에 저장
- [x] senderType에 따라 사용자 메시지는 오른쪽(파란색), 챗봇 메시지는 왼쪽(회색) 정렬 및 스타일 적용
- [x] 안내 멘트(GUIDE_MESSAGE)를 항상 메시지 목록 최상단에 고정 표시 (DB 저장 없이 프론트에서만 렌더링, 추후 안내 멘트 수정 예정)
- [x] userId, repoId 등 파라미터 전달 및 네이밍 camelCase로 통일

**리뷰**

- **c99-dev** 승인

**코드 의견**

- `src/pages/RepositoryPage.jsx:663` **gnxm37**: 무조건 index를 제거하였더니 오히려 UI가 깨져서, 현재 구조를 유지하려 합니다.

  > Copilot: Consider using a more reliably unique key for chat messages instead of falling back to the array index, which can lead to issues with component re-rendering.
  > ```suggestion
  >                   {chatMessages.map((msg) => (
  >                     <div
  >                       key={msg.messageId || msg.tempId}
  > ```

<a id="pr-35"></a>

## 35. feature: 알림 localstorage 저장 및 토글 상태랑 동기화 구현

Pracrobo · 2025-06-05 작성 · 2025-06-07 병합 · 파일 12개 +437 −102 · [커밋 c2887bb](https://github.com/c99-dev/AIssue/commit/c2887bbec4c0a0dcdc83a9fa5bdfd61fa9d5f6ff)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 알림 기능 1차 작업분 완성

**🖥️ Frontend 작업 내용**

- [x] local storage 저장 작업
- [x] toggle상태랑 local storage 저장이랑 동기화

**리뷰**

- **gnxm37** 승인

<a id="pr-36"></a>

## 36. fix: 저장소 크기 제한을 3MB에서 5MB로 변경

c99-dev · 2025-06-05 작성 · 2025-06-05 병합 · 파일 1개 +2 −2 · [커밋 a21f2e6](https://github.com/c99-dev/AIssue/commit/a21f2e64a0d4ade013ff849b2deb3a2d173f846c)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 안내 글자 변경

**리뷰**

- **gnxm37** 승인

<a id="pr-37"></a>

## 37. fix: SSE 알림 스트림 URL을 환경에 따라 자동 적용되도록 api.js의 API_BASE_URL 사용

gnxm37 · 2025-06-08 작성 · 2025-06-08 병합 · 파일 1개 +6 −6 · [커밋 0d64268](https://github.com/c99-dev/AIssue/commit/0d6426836562f426f5c8d68e0112bcf79d9118e7)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 알림 SSE 스트림 URL을 환경에 따라 자동 적용되도록 개선
- use-notification.js에서 알림 스트림(EventSource) URL 하드코딩 제거 및 api.js의 API_BASE_URL 사용

**🖥️ Frontend 작업 내용**

- [x] use-notification.js에서 EventSource 생성 시 api.js의 API_BASE_URL을 활용하도록 수정
- [x] 로컬/운영 환경 모두에서 알림 SSE가 정상 동작하도록 환경별 URL 자동 적용

<a id="pr-38"></a>

## 38. fix: withCredentials:false

gnxm37 · 2025-06-08 작성 · 2025-06-08 병합 · 파일 1개 +2 −1 · [커밋 09d18ae](https://github.com/c99-dev/AIssue/commit/09d18ae38beb9a7e730f18c525f3e8ee7a2e3957)

**🧐 어떤 PR인가요? (What's in this PR?)**

- withCredentials:false로 수정

<a id="pr-39"></a>

## 39. feat: SSE 알림 연결 및 권한 체크 로직 개선, 로그 추가

gnxm37 · 2025-06-08 작성 · 2025-06-08 병합 · 파일 1개 +3 −1 · [커밋 d00ec00](https://github.com/c99-dev/AIssue/commit/d00ec00fb2a9aa61605dcbb0e9fe74d072d5f3fc)

**🧐 어떤 PR인가요? (What's in this PR?)**

- SSE 알림 연결 및 권한 체크 로직 개선, 로그 추가

**🖥️ Frontend 작업 내용**

- [x] 배포환경에서 SSE 에러 해결을 위한 테스트

<a id="pr-40"></a>

## 40. feat: 불필요한 알림 관련 console.log 제거 및 토글 시 연결 상태만 출력하도록 개선

gnxm37 · 2025-06-08 작성 · 2025-06-10 병합 · 파일 14개 +253 −116 · [커밋 f38ea2b](https://github.com/c99-dev/AIssue/commit/f38ea2b5f9b8d9d9ecd413e25b66c321df02036b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 브라우저 알림 및 SSE 관련 불필요한 console.log, console.warn 등 디버깅용 로그 제거
- 알림 연결 상태 콘솔 출력이 토글 시에만 나타나도록 개선

**🖥️ Frontend 작업 내용**

- [x] notificationService.js에서 알림 권한, 알림 전송 관련 console.log/console.warn 제거
- [x] 전체적으로 불필요한 콘솔 출력 정리

**코드 의견**

- `src/services/notificationService.js:8` **gnxm37**: 버튼 토글 정상작동 여부를 위해 하나는 남겨놓았습니다.

  > Copilot: [nitpick] Consider removing this console.log or converting it to a debug-level log to avoid exposing internal state in production, in line with the overall goal of reducing unnecessary logs.

<a id="pr-41"></a>

## 41. 이슈 목록 및 상세 조회 기능 개선과 AI 분석 요청 추가

c99-dev · 2025-06-09 작성 · 2025-06-09 병합 · 파일 8개 +2424 −309 · [커밋 bca445c](https://github.com/c99-dev/AIssue/commit/bca445c5a433a6964f798faebbd3af347a2ba6c1)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 코드 정리와 스타일 일관성을 적용
- 저장소 크기 제한을 10MB로 변경
- 이슈 목록 및 상세 조회 기능을 구현

**🖥️ Frontend 작업 내용**

- [x] AI 이슈 분석 요청 기능 추가
- [x] 이슈 목록 및 상세 조회 구현

<a id="pr-42"></a>

## 42. refactor: useParams에서 id 대신 repoId 직접 사용으로 코드 간소화

c99-dev · 2025-06-09 작성 · 2025-06-09 병합 · 파일 4개 +68 −20 · [커밋 b04de4a](https://github.com/c99-dev/AIssue/commit/b04de4ac1e3a1b758e9c40acc38413590d484f77)

**🧐 어떤 PR인가요? (What's in this PR?)**

- useParams에서 id 대신 repoId 직접 사용으로 코드 간소화

<a id="pr-43"></a>

## 43. 라이선스 정보 로직 간소화 및 API 응답 기반으로 변경

c99-dev · 2025-06-10 작성 · 2025-06-10 병합 · 파일 1개 +13 −57 · [커밋 3a7d5bb](https://github.com/c99-dev/AIssue/commit/3a7d5bb0dc92668d1ee41ca8b02be5d9948f6fbb)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 라이선스 정보를 API 응답에 기반하여 동적으로 가져오도록 로직 수정

**🖥️ Frontend 작업 내용**

- [x]  기존의 하드코딩된 라이선스 정보를 제거하고, API에서 제공하는 라이선스 정보를 활용하도록 변경

<a id="pr-44"></a>

## 44. feat: 정책 페이지 UI 일관성 개선 및 카드형 레이아웃 적용

gnxm37 · 2025-06-10 작성 · 2025-06-10 병합 · 파일 6개 +237 −197 · [커밋 d20afce](https://github.com/c99-dev/AIssue/commit/d20afcef464cf67f77cd855a47c297d4c680484b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 정책 관련 페이지(쿠키정책, 개인정보처리방침, 서비스약관) UI 일관성 개선
- 카드형 레이아웃 및 헤더/본문 스타일 통일
- 랜딩페이지 캡쳐본(이슈 디테일, 이슈 목록)수정
- 플랜 비교 표 모든 셀 중앙 정렬 및 레이아웃 개선

**🖥️ Frontend 작업 내용**

- [x] 각 정책 페이지에 카드형 본문 UI 적용
- [x] 헤더에 아이콘, 제목, 업데이트일 표시
- [x] 본문 리스트, 제목, 구분선 등 스타일 일관성 적용
- [x] 라이트/다크모드 대응

<a id="pr-45"></a>

## 45. Feature/chatbot

gnxm37 · 2025-06-11 작성 · 2025-06-11 병합 · 파일 2개 +25 −14 · [커밋 345d6c8](https://github.com/c99-dev/AIssue/commit/345d6c87b925b9127b36e3c5e12c7a0b5390420b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 챗봇 메시지 처리 로직 개선
- 이전 대화 히스토리를 프롬프트에 반영하여 맥락 기반 답변 지원

**🖥️ Frontend 작업 내용**

- [x] 챗봇 메시지 배열(messages)에 이전 질문/답변 전체를 포함하여 서버로 전달
- [x] 대화 히스토리가 누락되지 않도록 메시지 생성 및 전송 로직 수정

<a id="pr-46"></a>

## 46. Feature/chatbot

gnxm37 · 2025-06-11 작성 · 2025-06-11 병합 · 파일 3개 +40 −10 · [커밋 ed1df30](https://github.com/c99-dev/AIssue/commit/ed1df3087312759a44eb2044bcb721ac2ffa7ffc)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 프로필 페이지에서 월간 AI 챗봇 메시지 및 저장소 분석 사용량을 payment API로 조회하도록 변경
- 요금제별 기능 안내 문구 수정 및 중복/불명확한 표현 개선

**🖥️ Frontend 작업 내용**

- [x] paymentService의 getMonthlyUsage 함수로 월간 사용량 데이터 요청
- [x] 조회 결과를 상태로 반영하여 프로필 페이지에 실시간 사용량 표시

<a id="pr-47"></a>

## 47. UI 개선 및 마크다운 렌더링 추가

c99-dev · 2025-06-11 작성 · 2025-06-11 병합 · 파일 12개 +1306 −320 · [커밋 22e1ee2](https://github.com/c99-dev/AIssue/commit/22e1ee27bb012a769eb6a633881e6aea725a569c)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 코드 블록 하이라이팅을 위한 라이브러리를 추가
- 마크다운 렌더링을 개선
- 분석 진행 상태 확인 주기를 단축
- 여러 페이지에서 로딩 중 표시 개선
- HomePage와 IssuePage에서 repoId 사용 방식을 개선

**🖥️ Frontend 작업 내용**

- [x] react-markdown 라이브러리와 관련 플러그인을 추가하여 마크다운이 잘 출력될 수 있도록 구현
- [x] 분석 상태 로딩 스피너가 여러가지로 혼재하여 하나로 수정
- [x] 분석 상태 확인 주기를 1초로 단축

<a id="pr-48"></a>

## 48. Feature/email-notification

Pracrobo · 2025-06-11 작성 · 2025-06-12 병합 · 파일 11개 +139 −40 · [커밋 e7eacd0](https://github.com/c99-dev/AIssue/commit/e7eacd08920b553142dd8fb1ba951b3870ee6d72)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 이메일 전송 알림 로직 구현

**🖥️ Frontend 작업 내용**

- [x] 이메일 알림 관련 로직

<a id="pr-49"></a>

## 49. AI 분석 탭 UI 개선 및 상태 표시 로직 정리

c99-dev · 2025-06-11 작성 · 2025-06-11 병합 · 파일 1개 +167 −184 · [커밋 0a8e694](https://github.com/c99-dev/AIssue/commit/0a8e694a2ea833e0eefd94c31698965bd7e1a22a)

**🧐 어떤 PR인가요? (What's in this PR?)**

- AI 분석 탭의 사용자 인터페이스를 개선하고 상태 표시 로직을 정리

**🖥️ Frontend 작업 내용**

- [x] AI 분석 탭에서 여러 로딩 스피너가 나오던 것을 삭제

<a id="pr-50"></a>

## 50. 저장소 크기 제한을 50MB로 증가

c99-dev · 2025-06-11 작성 · 2025-06-11 병합 · 파일 2개 +8 −3 · [커밋 660ae05](https://github.com/c99-dev/AIssue/commit/660ae051be37f15cf9710be5640b7d3f684797a7)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 크기 초과 오류 메시지를 10MB에서 50MB로 업데이트하여 더 큰 저장소를 지원하도록 변경

<a id="pr-51"></a>

## 51. Update deploy.yml

c99-dev · 2025-06-12 작성 · 2025-06-12 병합 · 파일 1개 +2 −2 · [커밋 0203a6b](https://github.com/c99-dev/AIssue/commit/0203a6b499f5bc0843b12c311a7354d71921aace)

**🧐 어떤 PR인가요? (What's in this PR?)**

- Update deploy.yml

<a id="pr-54"></a>

## 54. feat: 다크 및 라이트 모드에 따라 코드 하이라이팅 스타일 경로 수정

c99-dev · 2025-06-12 작성 · 2025-06-12 병합 · 파일 3개 +237 −3 · [커밋 6ae7dce](https://github.com/c99-dev/AIssue/commit/6ae7dce0cd9b05ef1a7336110e4bf020cc04e7ef)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 다크 및 라이트 모드에 따라 코드 하이라이팅 스타일 경로 수정

<a id="pr-55"></a>

## 55. 코드 스니펫에 언어 지정 및 마크다운 코드블록으로 렌더링 추가

c99-dev · 2025-06-12 작성 · 2025-06-12 병합 · 파일 1개 +80 −45 · [커밋 48b019a](https://github.com/c99-dev/AIssue/commit/48b019a2497f984754fe9f83570706236d8a5b55)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 코드 스니펫을 마크다운 코드블록으로 렌더링하며, 파일 확장자에 따라 언어를 자동으로 지정하는 기능을 추가

<a id="pr-56"></a>

## 56. fix: dropdown 모드 변경시 창 변경

Pracrobo · 2025-06-12 작성 · 2025-06-12 병합 · 파일 4개 +120 −79 · [커밋 e305ec8](https://github.com/c99-dev/AIssue/commit/e305ec80cc9e81ff4e2fdf99e3206113b3ed28cb)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 드롭다운 버튼 사라지게 만들기
- 내프로필(navbar) dropdownMenu컴포넌트에 맞게 수정

**🖥️ Frontend 작업 내용**

- [x] dropdown 컴포넌트명 변경camelCase
- [x] 다크모드/라이트모드 드롭다운 클릭시 드롭다운 사라지게 변경
- [x] 컴포넌트 Bug 수정 (dropdown  컴포넌트 적용시 navbar 링크 클릭 에러) : state 상태 변경, button으로 변경 navigate로 링크 연결

<a id="pr-57"></a>

## 57. fix: email 알림 기능 상태 저장 여부 버그 개선

Pracrobo · 2025-06-12 작성 · 2025-06-12 병합 · 파일 2개 +58 −7 · [커밋 52bf28e](https://github.com/c99-dev/AIssue/commit/52bf28e5aad4371c615728a5129b1a56cf3cee16)

**🧐 어떤 PR인가요? (What's in this PR?)**

- email 알림 기능 상태 저장 여부 버그 개선

**🖥️ Frontend 작업 내용**

- [x] email 알림 기존 상태 조회
- [x] email 알림 낙관적 UI로 개선
- [x] email 알림 DB 저장 내용 조회하는 라우터연결 추가

<a id="pr-60"></a>

## 60. fix: 저장소 크기 제한을 50MB에서 30MB로 변경

c99-dev · 2025-06-13 작성 · 2025-06-13 병합 · 파일 1개 +2 −2 · [커밋 7760fcf](https://github.com/c99-dev/AIssue/commit/7760fcf0b6bf4974971559c4ec45c0f8ff6be603)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 크기 제한을 50MB에서 30MB로 변경

<a id="pr-61"></a>

## 61. refactor: 이슈 페이지 AI 분석 결과 표시 로직 개선 및 상태 관리 최적화

c99-dev · 2025-06-13 작성 · 열림 · 파일 1개 +278 −238

**🧐 어떤 PR인가요? (What's in this PR?)**

- 이슈 페이지 AI 분석 결과 표시 로직 개선 및 상태 관리 최적화

<a id="pr-62"></a>

## 62. Feature/chatbot

gnxm37 · 2025-06-15 작성 · 2025-06-15 병합 · 파일 5개 +166 −64 · [커밋 e56415a](https://github.com/c99-dev/AIssue/commit/e56415a8f181c464187b5ff2d3a1116a4dc1d7ae)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 마지막 분석일 날짜 표기 및 분석 상태 뱃지 UI 개선
- 챗봇 탭 진입 및 답변 수신 시 AI 챗봇 메시지 사용량 실시간 조회 및 한도 초과 처리

**🖥️ Frontend 작업 내용**

- [x] 마지막 분석일을 YYYY.MM.DD 형식으로 표기하도록 formatDateOnly 함수 적용
- [x] 마지막 분석일 날짜와 분석 상태 뱃지를 나란히 표시하는 UI 반영
- [x] 챗봇 탭 진입 시 paymentService.getMonthlyUsage()로 사용량 조회 및 한도 초과 여부 반영
- [x] 챗봇 답변이 도착할 때마다 사용량을 재조회하여 한도 초과 상태 실시간 반영

<a id="pr-63"></a>

## 63. 라이선스 정보 및 제한 사항 업데이트

c99-dev · 2025-06-15 작성 · 2025-06-15 병합 · 파일 1개 +82 −69 · [커밋 dc0bb8a](https://github.com/c99-dev/AIssue/commit/dc0bb8a48b6598b5cb890570c5fb6c250f97a111)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 기본 라이선스 정보와 라이선스가 없는 경우의 안내 문구를 개선

<a id="pr-64"></a>

## 64. Update README.md

gnxm37 · 2025-06-19 작성 · 2025-06-19 병합 · 파일 1개 +43 −3 · [커밋 b65c50f](https://github.com/c99-dev/AIssue/commit/b65c50fe2e45afa6551dfa006d7464c422b86b70)

<a id="pr-65"></a>

## 65. Update README.md

gnxm37 · 2025-06-19 작성 · 2025-06-19 병합 · 파일 1개 +39 −28 · [커밋 10002a1](https://github.com/c99-dev/AIssue/commit/10002a1080fe3c77b472ad5e614fe2cd6c18e224)

<a id="pr-66"></a>

## 66. Update README.md

gnxm37 · 2025-06-19 작성 · 2025-06-19 병합 · 파일 1개 +1 −1 · [커밋 9cdc5a2](https://github.com/c99-dev/AIssue/commit/9cdc5a239dac5ee481a41bc1106f11ca5a621627)

**🧐 어떤 PR인가요? (What's in this PR?)**

- README 추가 수정

<a id="pr-67"></a>

## 67. docs: Mai-Nova 이전에 맞춰 저장소 링크 갱신

c99-dev · 2026-09-08 작성 · 2026-09-08 병합 · 파일 1개 +2 −2 · [커밋 7cd3d33](https://github.com/c99-dev/AIssue/commit/7cd3d33f98f0a46b61a9c58b20fb705558b1c4e5)

Mai-Nova 조직에서 c99-dev 개인 계정으로 저장소를 이전하면서 문서의 저장소 링크가 이전 주소를 가리키고 있었습니다. README와 기여 안내의 GitHub URL을 실제 개인 저장소 주소로 갱신합니다.

문서 URL 치환만 확인했으며 코드 변경은 없습니다. 당시 서버 사용 종료 확인에 따라 기존 자동 배포 workflow는 중지된 상태입니다.
