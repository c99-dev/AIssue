# API 서버(Express) PR 기록

2025년 `AIssue-BE-Express` 저장소의 PR 55개입니다. 표기 방법은 [안내](README.md)에 있습니다.

| PR | 제목 | 작성자 | 날짜 | 결과 |
|---|---|---|---|---|
| [1](#pr-1) | Feature/login | gnxm37 | 2025-05-23 | 병합 |
| [2](#pr-2) | Update .gitignore | c99-dev | 2025-05-22 | 병합 |
| [3](#pr-3) | feat: Add CODEOWNERS file | gnxm37 | 2025-05-22 | 병합 |
| [4](#pr-4) | feat: Add PR template for login feature changes | gnxm37 | 2025-05-23 | 병합 |
| [5](#pr-5) | Feature/repository | Pracrobo | 2025-05-23 | 닫음 |
| [6](#pr-6) | Update example.md | gnxm37 | 2025-05-23 | 닫음 |
| [7](#pr-7) | feat: Create PULL_REQUEST_TEMPLATE.md | gnxm37 | 2025-05-23 | 병합 |
| [8](#pr-8) | feat: Delete .github/PULL_REQUEST_TEMPLATE directory | gnxm37 | 2025-05-23 | 병합 |
| [9](#pr-9) | Feature/repository merge | Pracrobo | 2025-05-25 | 닫음 |
| [10](#pr-10) | Update PULL_REQUEST_TEMPLATE.md | gnxm37 | 2025-05-24 | 병합 |
| [11](#pr-11) | Feature/login | gnxm37 | 2025-05-27 | 병합 |
| [12](#pr-12) | Feature/repository search 기능, tracked CRD 기능 merge 용 | Pracrobo | 2025-05-26 | 닫음 |
| [13](#pr-13) | Feature/repository search 기능, tracked CRD 기능 merge 용 | Pracrobo | 2025-05-26 | 닫음 |
| [14](#pr-14) | Feature/repository search 기능, tracked CRD 기능 merge 용 | Pracrobo | 2025-05-27 | 병합 |
| [15](#pr-15) | chore: 배포 환경용 .env 설정(GITHUB_REDIRECT_URI, FRONTEND_URL 등) 적용 | gnxm37 | 2025-05-27 | 닫음 |
| [16](#pr-16) | feat: Database 폴더 DDL, DML 추가 | Pracrobo | 2025-05-27 | 병합 |
| [17](#pr-17) | Create deploy.yml | c99-dev | 2025-05-27 | 병합 |
| [18](#pr-18) | style: eslint 추가(extentsion js/recommended) | Pracrobo | 2025-05-28 | 병합 |
| [19](#pr-19) | Feature/payment | gnxm37 | 2025-05-29 | 병합 |
| [20](#pr-20) | Update CODEOWNERS | gnxm37 | 2025-05-29 | 병합 |
| [21](#pr-21) | fix: 문자 포팅 Model쪽으로 전환 | Pracrobo | 2025-05-30 | 병합 |
| [22](#pr-22) | fix: DML user_tracked_repositories 데이터 추가 | Pracrobo | 2025-05-30 | 병합 |
| [23](#pr-23) | Feature/cookie | gnxm37 | 2025-05-30 | 병합 |
| [24](#pr-24) | refactor: eslint 설정 파일 삭제 | c99-dev | 2025-06-01 | 병합 |
| [25](#pr-25) | Feature/cookie | gnxm37 | 2025-06-01 | 병합 |
| [26](#pr-26) | Feature/refresh token handling | gnxm37 | 2025-06-01 | 병합 |
| [27](#pr-27) | Feature/analyze-repository | c99-dev | 2025-06-02 | 병합 |
| [28](#pr-28) | refactor(auth): 로그아웃 비동기 후처리 및 에러 핸들링 주석 개선 | gnxm37 | 2025-06-03 | 병합 |
| [29](#pr-29) | Feature/chatbot | gnxm37 | 2025-06-08 | 병합 |
| [30](#pr-30) | Feature/analyze-repo | c99-dev | 2025-06-05 | 병합 |
| [31](#pr-31) | feature: sse 라우트 연결 및 sse 로직 추가, notifcation controller 및 user정보 조회 추가 | Pracrobo | 2025-06-07 | 병합 |
| [32](#pr-32) | fix: file name change | gnxm37 | 2025-06-08 | 병합 |
| [33](#pr-33) | refactor: DB 시간대가 Asia/Seoul로 맞춰져 있어 사용자 날짜/시간 변환 로직 및 9시간 보정 코드 제거 | gnxm37 | 2025-06-09 | 병합 |
| [34](#pr-34) | 여러 저장소의 이슈 조회 및 AI 분석 기능 추가 | c99-dev | 2025-06-09 | 병합 |
| [35](#pr-35) | feat: 저장소 분석 시 열린 이슈 수 로깅 추가 | c99-dev | 2025-06-10 | 병합 |
| [36](#pr-36) | 저장소 컨텍스트 기반 질문 답변 기능 추가 및 CONTRIBUTING 파일명 감지 로직 구현 | c99-dev | 2025-06-10 | 병합 |
| [37](#pr-37) | 라이선스 정보 조회 기능 및 코드 정리 추가 | c99-dev | 2025-06-10 | 병합 |
| [38](#pr-38) | refactor: 코드 정리를 위한 변수 선언 및 오류 메시지 개선 | c99-dev | 2025-06-10 | 병합 |
| [39](#pr-39) | Feature/chatbot | gnxm37 | 2025-06-11 | 병합 |
| [40](#pr-40) | feature: DDL문 이메일 전송 여부 추가 | Pracrobo | 2025-06-11 | 병합 |
| [41](#pr-41) | GitHub API 연동을 통한 이슈 댓글 조회 기능 추가 및 개선 | c99-dev | 2025-06-11 | 병합 |
| [42](#pr-42) | Feature/chatbot | gnxm37 | 2025-06-11 | 병합 |
| [43](#pr-43) | Feature/email-notification | Pracrobo | 2025-06-11 | 병합 |
| [44](#pr-44) | feature: .env.example email 관련 세팅 추가 | Pracrobo | 2025-06-11 | 병합 |
| [46](#pr-46) | fix: 이메일 알림 기능 버그 개선 (이전 상태 조회 API 라우터 및 로직 추가) | Pracrobo | 2025-06-12 | 병합 |
| [49](#pr-49) | fix: 플라스크 API 요청 타임아웃을 5분으로 증가 | c99-dev | 2025-06-13 | 병합 |
| [50](#pr-50) | Feature/chatbot | gnxm37 | 2025-06-15 | 병합 |
| [51](#pr-51) | CONTRIBUTING.md 파일 작성 | Pracrobo | 2025-06-15 | 병합 |
| [52](#pr-52) | README.md 파일 업데이트 및 내용 추가 | c99-dev | 2025-06-15 | 병합 |
| [53](#pr-53) | Update README.md | c99-dev | 2025-06-15 | 병합 |
| [54](#pr-54) | Create LICENSE | c99-dev | 2025-06-16 | 병합 |
| [55](#pr-55) | Update README.md | c99-dev | 2025-06-16 | 병합 |
| [56](#pr-56) | fix: CONTRIBUTING.md master -> main으로 수정 | Pracrobo | 2025-06-16 | 병합 |
| [57](#pr-57) | Update README.md | Pracrobo | 2025-06-16 | 병합 |
| [58](#pr-58) | docs: Mai-Nova 이전에 맞춰 저장소 링크 갱신 | c99-dev | 2026-09-08 | 병합 |

<a id="pr-1"></a>

## 1. Feature/login

gnxm37 · 2025-05-22 작성 · 2025-05-23 병합 · 파일 8개 +1578 −74 · [커밋 72aafd1](https://github.com/c99-dev/AIssue/commit/72aafd1245515ba263bfce046984b5e413cef004)

feat: Enable user login and logout

**리뷰**

- **c99-dev**: 브런치 전략으로 github-flow을 가져가는 만큼 PR의 내용을 상세하게 적어주세요
  이 참에 내일 PR템플릿을 만들어서 설정해보시면 좋을 것 같습니다
- **c99-dev**: 이건 PR로 올리지 않고 push해서 몰랐던 사항인데, src 안에 있는 내용들을 전부 밖으로 빼주세요. 불필요한 폴더 구조가 하나 줄어들 것 같습니다
  단, 이 변경을 병합하기 전에 @Pracrobo @Soberanalysts 두 분에게 하던 작업을 모두 병합시키고 작업해주세요
  안그러면 대참사가 벌어질지도..?
- **c99-dev** 승인: LGTM!

**코드 의견**

- `src/controllers/authController.js:4` **c99-dev**: 지금 주석 내용은 괜찮을 것 같습니다
  다만, 추후 추적을 위해서 "TODO:" 라는 내용을 앞에 붙여주세요

  > Copilot: [nitpick] The inline comment is in Korean while the rest of the codebase uses English comments. For consistency, translate this comment to English.
  > ```suggestion
  > const users = []; // In a real service, a database would be used
  > ```

<a id="pr-2"></a>

## 2. Update .gitignore

c99-dev · 2025-05-22 작성 · 2025-05-22 병합 · 파일 1개 +144 −2 · [커밋 07b942d](https://github.com/c99-dev/AIssue/commit/07b942dba6a5f8cee871a3d973219928081313f3)

**리뷰**

- **gnxm37** 의견: .gitignore 확인완료
- **gnxm37** 승인

<a id="pr-3"></a>

## 3. feat: Add CODEOWNERS file

gnxm37 · 2025-05-22 작성 · 2025-05-22 병합 · 파일 1개 +2 −0 · [커밋 a5d542c](https://github.com/c99-dev/AIssue/commit/a5d542ce1e78a16aef9f0432ac953c715c80c03e)

CODEOWNERS 파일 추가

**리뷰**

- **c99-dev** 승인

<a id="pr-4"></a>

## 4. feat: Add PR template for login feature changes

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +34 −0 · [커밋 5489421](https://github.com/c99-dev/AIssue/commit/548942152021866aea0dd4e680aeebc390d5c438)

로그인 관련 기능 변경 PR을 위한 템플릿을 추가
이를 통해 GitHub Flow 전략에 맞춰 PR 내용의 일관성과 상세함을 확보

**리뷰**

- **c99-dev** 승인

<a id="pr-5"></a>

## 5. Feature/repository

Pracrobo · 2025-05-23 작성 · 닫음 · 파일 12개 +434 −3

- repository 기능은 구현중
- db_index.js 는 pool 생성 후 연결
- db_env.js는 mysql과  express와 연결

**리뷰**

- **c99-dev** 수정 요청
- **Pracrobo** 의견: 수정함

**코드 의견**

- `.env.dbexample:1` **c99-dev**: 보통 아래 같은 방식으로 .env.example 파일 만듭니다 확인해서 수정해주세요
  ```
  # MySQL 접속 정보
  MYSQL_HOST=your_mysql_host
  MYSQL_PORT=3306
  MYSQL_DB=your_database_name
  MYSQL_USER=your_database_user
  MYSQL_PASSWORD=your_database_password
  ```
- `src/controllers/repositoryControllers.js:26` **c99-dev**: page와 per_page가 없는 경우는, 클라이언트에서 잘못 요청한 것이기 때문에, 서버에서 오류가 발생했더라도 400을 반환하는 것이 일반적입니다

  > Copilot: A 500 status code typically indicates a server error. Since the error is due to missing query parameters ('page' or 'per_page'), a 400 (Bad Request) status might be more appropriate.
  > ```suggestion
  >       return res.status(400).json({'error' : '잘못된 서버 요청'})
  > ```

- `.gitignore:2` **c99-dev**: 이미 파일 내용에 있어서 중복됩니다 삭제해주세요
- `src/controllers/repositoryControllers.js:5` **c99-dev**: 주석을 간결하게 작성해주세요 예를 들면,
  // Github 저장소 검색
  정도가 무난할 것 같습니다
- `src/models/repositoryModels.js:9` **c99-dev**: like 에 비해서 index를 사용하기 때문에 너무 좋은 패턴입니다 good
- `src/routes/repositoryRoutes.js:1` **c99-dev**: 이 페이지에서 주석으로 남아있는 코드들은 모두 지워주세요
- `src/services/repositorySevices.js:1` **c99-dev**: 이 페이지에서 주석으로 남아있는 코드들은 모두 지워주세요
- `src/models/repositoryModels.js:7` **c99-dev**: 이 코드는 계속해서 pool을 생성하기 때문에 서버 실행 최초 1번만 실행해서 재사용할 수 있도록 수정해주세요
  예를 들어 `conn.query`이 아니라 `pool.query` 형태로 보낼 수 있을 것 같습니다

  > Copilot: Currently, a new connection pool is created for each query. Consider initializing the connection pool once at module initialization and reusing it to improve performance.
  > ```suggestion
  > import { getConnectionPool } from "../config/db_index.js";
  >
  > const pool = getConnectionPool();
  >
  > // 내가 저장한 목록 중 특정 repository 찾기
  > async function selectRepository(word) {
  >   const [results] = await pool.query(
  > ```

<a id="pr-6"></a>

## 6. Update example.md

gnxm37 · 2025-05-23 작성 · 닫음 · 파일 1개 +8 −8

<a id="pr-7"></a>

## 7. feat: Create PULL_REQUEST_TEMPLATE.md

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +29 −0 · [커밋 004a1bd](https://github.com/c99-dev/AIssue/commit/004a1bdf39ff14a0bdd4cc79abbf2dca823481b2)

**리뷰**

- **Pracrobo** 승인

<a id="pr-8"></a>

## 8. feat: Delete .github/PULL_REQUEST_TEMPLATE directory

gnxm37 · 2025-05-23 작성 · 2025-05-23 병합 · 파일 1개 +0 −34 · [커밋 8febba6](https://github.com/c99-dev/AIssue/commit/8febba640ecd3b37d61d68a62a3d04b5a92015d3)

**리뷰**

- **Pracrobo** 승인

<a id="pr-9"></a>

## 9. Feature/repository merge

Pracrobo · 2025-05-23 작성 · 닫음 · 파일 12개 +344 −3

**🧐 어떤 PR인가요? (What's in this PR?)**

- merge용 repository 코드

**🖥️ Backend 작업 내용**
- 없음

<a id="pr-10"></a>

## 10. Update PULL_REQUEST_TEMPLATE.md

gnxm37 · 2025-05-23 작성 · 2025-05-24 병합 · 파일 1개 +1 −1 · [커밋 9dc18ee](https://github.com/c99-dev/AIssue/commit/9dc18ee2b08a2ff14b8cf730d43751519019dc70)

**리뷰**

- **c99-dev** 승인

<a id="pr-11"></a>

## 11. Feature/login

gnxm37 · 2025-05-25 작성 · 2025-05-27 병합 · 파일 14개 +393 −121 · [커밋 43bfd6d](https://github.com/c99-dev/AIssue/commit/43bfd6db35c0a4a4b75beba72505262ba0b57fca)

**🧐 어떤 PR인가요? (What's in this PR?)**

- OAuth 로그인 시 사용자 정보를 DB에 저장
- /auth/github/delete API를 통해 사용자 계정 데이터 완전 삭제 기능 추가
- 계정 삭제 시 DB에서 사용자 정보 영구 삭제 처리
- 폴더 구조 변경 (src 폴더 제거)

**🖥️ Backend 작업 내용**

- [x] GitHub OAuth 로그인 시 사용자 정보를 MySQL DB(users 테이블)에 저장
- [x] 사용자 계정 삭제 API(/auth/github/delete) 구현 및 인증 미들웨어 적용
- [x] 계정 삭제 시 DB에서 해당 사용자 정보 완전 삭제 처리
- [x] GitHub 연동 해제(로그아웃) API(/auth/github/logout) 구현
- [x] express-jwt 미들웨어로 JWT 인증 처리 변경
- [x] DB 커넥션 풀 및 사용자 레포지토리 함수 개선

**리뷰**

- **c99-dev** 의견: comment 확인 부탁드립니다
- **c99-dev** 수정 요청
- **c99-dev** 승인: LGTM!

**코드 의견**

- `database/config.js:19` **c99-dev**: 개발 환경에서만 출력하는 것이 좋을 것 같습니다

  > Copilot: [nitpick] Logging database configuration details at startup can expose sensitive information; consider using a debug log level or removing this in production builds.
  > ```suggestion
  > // 환경 변수 로드 상태 확인 (개발 환경에서만)
  > if (process.env.NODE_ENV !== 'production') {
  >   console.debug('데이터베이스 설정 확인:', {
  >     host: config.MYSQL_HOST || '설정되지 않음',
  >     port: config.MYSQL_PORT || '설정되지 않음',
  >     user: config.MYSQL_USER || '설정되지 않음',
  >     database: config.MYSQL_DB || '설정되지 않음',
  >     password: config.MYSQL_PASSWORD ? '설정됨' : '설정되지 않음',
  >   });
  > }
  > ```

- `routes/auth.js:9` **c99-dev**: 로그아웃도 인증된 사용자만 사용할 수 있도록 수정하는 게 좋겠네요

  > Copilot: The logout endpoint is currently unprotected; add `verifyJWT` middleware to ensure only authenticated users can revoke their tokens.
  > ```suggestion
  > router.post('/github/logout', verifyJWT, logout);
  > ```

- `controllers/authController.js:54` **c99-dev**: access 토큰을 매개변수가 아닌 body나 http-only 쿠키에 담으라는 피드백이네요 고려해서 수정해주세요

  > Copilot: Embedding the GitHub access token in a URL query parameter risks leaking credentials via browser history or logs; consider returning it in a secure HTTP-only cookie or in the response body over HTTPS.

- `.gitignore:1` **c99-dev**: *.db 파일이 포함될 일이 있나요? 확인하시고 수정해주세요
- `controllers/authController.js:41` **c99-dev**: undefined로 값을 넣지 말고, 새 사용자 생성 후 생성된 ID를 가져와야할 것 같습니다
  createUser 반환 값에 user_id가 있으니 활용하면 좋을 것 같아요
- `controllers/authController.js:82` **c99-dev**: 이 내용에 대해 검토 한 번 해주세요

  > Copilot: [nitpick] In `logout`, the body field is `access_token` (snake_case) but in the callback response it's `accessToken` (camelCase). Consider normalizing to a single naming convention to avoid client confusion.
  > ```suggestion
  >     const { accessToken } = req.body;
  >     if (!accessToken) {
  >       return res.status(400).json({ message: 'accessToken is required' });
  >     }
  >     await githubService.revokeAccessToken(accessToken);
  > ```

- `controllers/authController.js:106` **c99-dev**: 이미 미들웨어에서 jwt 검증을 진행하는 것 같은데 아래와 같이 코드를 변경하는 게 낫지 않을까요? 확인 부탁드립니다
  ```javascript
  export const deleteAccount = async (req, res) => {
    try {
      // verifyJWT 미들웨어에서 이미 토큰 검증 완료
      const { githubId } = req.user;
  
      // DB에서 사용자 삭제
      await deleteUserByGithubId(githubId);
  
      res.json({ message: '계정이 삭제되었습니다' });
    } catch (err) {
      console.error(
        'Delete Account Error:',
        err?.response?.data || err.message || err
      );
      res
        .status(500)
        .json({
          message: '서버 내부 오류',
          error: err?.response?.data || err.message || err,
        });
    }
  };
  ```

<a id="pr-12"></a>

## 12. Feature/repository search 기능, tracked CRD 기능 merge 용

Pracrobo · 2025-05-26 작성 · 닫음 · 파일 17개 +535 −177

**🧐 어떤 PR인가요? (What's in this PR?)**

- repositories 라우터
    - search기능 구현
- tracked 라우터
    - tracked CRD
- 폴더 구조 변경 (src 폴더 제거)
- db 설정 변경

**🖥️ Backend 작업 내용**
API 명세서
- [x] REPO-001 : search '내 저장소' 목록 조회
- [x] REPO-002 : GitHub 저장소 검색 (공개 및 사용자 권한 저장소)
- [x] REPO-003 : '내 저장소'에 특정 저장소 추가
- [x] REPO-004 : '내 저장소'에서 특정 저장소 삭제

<a id="pr-13"></a>

## 13. Feature/repository search 기능, tracked CRD 기능 merge 용

Pracrobo · 2025-05-26 작성 · 닫음 · 파일 17개 +535 −177

**🧐 어떤 PR인가요? (What's in this PR?)**

- repositories 라우터
    - search기능 구현
- tracked 라우터
    - tracked CRD
- 폴더 구조 변경 (src 폴더 제거)
- db 설정 변경

**🖥️ Backend 작업 내용**
API 명세서
- [x] REPO-001 : search '내 저장소' 목록 조회
- [x] REPO-002 : GitHub 저장소 검색 (공개 및 사용자 권한 저장소)
- [x] REPO-003 : '내 저장소'에 특정 저장소 추가
- [x] REPO-004 : '내 저장소'에서 특정 저장소 삭제

**리뷰**

- **c99-dev**: 기존 파일 삭제 커밋 포함으로 pr 반려합니다.

<a id="pr-14"></a>

## 14. Feature/repository search 기능, tracked CRD 기능 merge 용

Pracrobo · 2025-05-26 작성 · 2025-05-27 병합 · 파일 23개 +958 −217 · [커밋 d3efe51](https://github.com/c99-dev/AIssue/commit/d3efe51544a7300337d763b5a6eeb90418b6855e)

**🧐 어떤 PR인가요? (What's in this PR?)**

- repositories/search 라우터
    - search기능 구현
- repositories/tracked 라우터
    - tracked CRD 구현
- 폴더 구조 변경 (src 폴더 제거)
- db 설정 변경

**🖥️ Backend 작업 내용**
API 명세서
- [x] REPO-001 : search '내 저장소' 목록 조회
- [x] REPO-002 : GitHub 저장소 검색 (공개 및 사용자 권한 저장소)
- [x] REPO-003 : '내 저장소'에 특정 저장소 추가
- [x] REPO-004 : '내 저장소'에서 특정 저장소 삭제

**리뷰**

- **c99-dev** 수정 요청
- **c99-dev** 승인: GG..

**코드 의견**

- `middlewares/validateQuery.js:10` **c99-dev**: export default를 사용해주세요

  > Copilot: [nitpick] Consider using ES module export syntax (e.g. 'export default') for consistency, as the rest of the project uses ES modules.
  > ```suggestion
  > export default validatePagination;
  > ```

- `middlewares/requireAuth.js:9` **c99-dev**: export default를 사용해주세요

  > Copilot: [nitpick] Consider using ES module export syntax to maintain consistency with other modules in the project.
  > ```suggestion
  > export default requireAuth;
  > ```

- `.gitignore:1` **c99-dev**: db 파일을 사용할 일이 없을 것 같습니다 지워주세요
- `controllers/repositoryControllers.js:45` **c99-dev**: 전체적인 코드에서 `githubRepoId`와 `github_repo_id`를 혼합해서 사용하시고 있으십니다. js에선 camel 케이스를 주로 사용함으로 `githubRepoId`로 통일해주세요
  다른 변수들도 동일하게 처리해주세요

  > Copilot: The query parameter for the GitHub repository ID is named 'githubRepoId' here, but the delete function uses 'github_repo_id'. Please standardize the parameter naming for consistency across endpoints.

- `services/repositoryServices.js:50` **c99-dev**: 앞으로 할 것들에 대한 주석은 "TODO:"를 붙여서 적어주세요
- `routes/repositoryRoutes.js:24` **c99-dev**: 오타 수정해주세요
- `controllers/repositoryControllers.js:83` **c99-dev**: camel case로 바꿔주세요
- `services/repositoryServices.js:6` **c99-dev**: selectRepository에서 false도 반환하는데, 그 때 response에 저장하면 에러 발생합니다 반환 값을 바꾸거나 if문을 넣거나,, 처리해주셔야 됩니다.

<a id="pr-15"></a>

## 15. chore: 배포 환경용 .env 설정(GITHUB_REDIRECT_URI, FRONTEND_URL 등) 적용

gnxm37 · 2025-05-27 작성 · 닫음 · 파일 1개 +2 −5

**🧐 어떤 PR인가요? (What's in this PR?)**

- 배포 환경에 맞는 .env.example 파일 작성 및 환경변수 명세 정비

**🖥️ Backend 작업 내용**

- [x] .env.example 파일에 배포용 URL, 콜백 경로 등 최신화
- [x] 환경변수 명칭 및 주석 정리로 가독성 향상

<a id="pr-16"></a>

## 16. feat: Database 폴더 DDL, DML 추가

Pracrobo · 2025-05-27 작성 · 2025-05-27 병합 · 파일 2개 +706 −0 · [커밋 0453502](https://github.com/c99-dev/AIssue/commit/045350243432636d5d5331fd03ba189a2d7bd9bb)

**🧐 어떤 PR인가요? (What's in this PR?)**

- Database 형상관리를 위한 파일 추가
- DDL, DML 추가

<a id="pr-17"></a>

## 17. Create deploy.yml

c99-dev · 2025-05-27 작성 · 2025-05-27 병합 · 파일 1개 +36 −0 · [커밋 363ae4b](https://github.com/c99-dev/AIssue/commit/363ae4be10c03d8699f7b68727ddb5cc27b2d2d9)

**🧐 어떤 PR인가요? (What's in this PR?)**

- main push시 자동 배포를 위한 deploy.yml 작성

<a id="pr-18"></a>

## 18. style: eslint 추가(extentsion js/recommended)

Pracrobo · 2025-05-28 작성 · 2025-05-28 병합 · 파일 6개 +1046 −11 · [커밋 0d727fa](https://github.com/c99-dev/AIssue/commit/0d727fa4a3704d424051865b11b2e6d3e32dcfdd)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 백엔드 eslint 추가
- extentsion js/recommended
- package.json

<a id="pr-19"></a>

## 19. Feature/payment

gnxm37 · 2025-05-28 작성 · 2025-05-29 병합 · 파일 5개 +95 −2 · [커밋 bd7b6b3](https://github.com/c99-dev/AIssue/commit/bd7b6b3e1217a594f3b2256e65c3f99a4184912b)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 결제 및 구독 상태를 조회할 수 있는 API 구현
- 프론트엔드에서 계정 정보, 구독 상태, 결제 내역 등을 조회할 수 있도록 사용자 관련 데이터 반환

**🖥️ Backend 작업 내용**

- [x] Toss Payments 결제 연동 및 결제 상태 확인 API 구현
- [x] Pro 플랜 구독/만료/취소/재구독 관련 로직 및 API 구현
- [x] 사용자 구독 정보 및 결제 상태 반환 API 구현

<a id="pr-20"></a>

## 20. Update CODEOWNERS

gnxm37 · 2025-05-29 작성 · 2025-05-29 병합 · 파일 1개 +1 −1 · [커밋 0228dc9](https://github.com/c99-dev/AIssue/commit/0228dc9cfac3fd4d1c74037a942fdc9412f59761)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 모든 파일 변경시 아래의 사용자에게 리뷰를 요청

<a id="pr-21"></a>

## 21. fix: 문자 포팅 Model쪽으로 전환

Pracrobo · 2025-05-29 작성 · 2025-05-30 병합 · 파일 4개 +87 −90 · [커밋 2a63de0](https://github.com/c99-dev/AIssue/commit/2a63de0fd6eec71cc68756a7ba4a0f407344ce32)

**🧐 어떤 PR인가요? (What's in this PR?)**

- express와 db와의 컨벤션 차이로 인한 snake_case를 camelCase로 변환하는 것들을 Service 쪽에서 Model로 옮김

**🖥️ Backend 작업 내용**

- [x] tracke중인 Repository 목록을 가져오는 로직 : Model쪽에서 문자포팅
- [x] Repository Service 수정
- [x] 이에 맞는 controller 수정

**리뷰**

- **c99-dev**: copilot 리뷰를 보면, 반환 유형에 일관성에 대한 이야기가 많은 것 같아요
  이전에 올렸던 pr들에서도 자주 보이던 패턴인데, 제가 보면 성공했을 때의 반환 값은 잘 작성하시는데 함수나 로직이 성공했을 때 말고 실패했을 때 데이터 흐름이 어떨지 고민해보면 좋을 것 같습니다!
  그래서 리뷰에서 변경하신 두 곳에서 반환 유형의 일관성을 유지하라는 내용을 고치면서 실패하는 호출도 시도해보면 좋을 것 같습니다
  일부러 이상한 요청을 보낸다던지 코드를 일부러 이상하게 수정한다든지.. 그러면 이해가 빠를 것 같아요!
- **c99-dev** 승인: LGTM!

<a id="pr-22"></a>

## 22. fix: DML user_tracked_repositories 데이터 추가

Pracrobo · 2025-05-30 작성 · 2025-05-30 병합 · 파일 1개 +15 −8 · [커밋 e87f274](https://github.com/c99-dev/AIssue/commit/e87f2741750c8238f009f7331abca0dc6da0f8cb)

**🧐 어떤 PR인가요? (What's in this PR?)**
database 데이터 추가

**리뷰**

- **c99-dev** 승인

<a id="pr-23"></a>

## 23. Feature/cookie

gnxm37 · 2025-05-30 작성 · 2025-05-30 병합 · 파일 7개 +62 −21 · [커밋 4b2eb0a](https://github.com/c99-dev/AIssue/commit/4b2eb0a4be709d6b08c1c70f6a95b991867bb405)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 서버에서만 쿠키를 읽어 GitHub API 요청 등에 사용하도록 구조 개선

**🖥️ Backend 작업 내용**

- [x] GitHub Access Token을 HttpOnly 쿠키로만 저장하도록 변경
- [x] githubAccessToken이 프론트엔드로 반환되지 않도록 보안 강화
- [x] tokenPayload 및 응답 데이터에서 githubAccessToken 제거

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-24"></a>

## 24. refactor: eslint 설정 파일 삭제

c99-dev · 2025-05-31 작성 · 2025-06-01 병합 · 파일 1개 +0 −16 · [커밋 f3713b8](https://github.com/c99-dev/AIssue/commit/f3713b8861ba4ff0fcf4328e3b613cddc8906922)

**🧐 어떤 PR인가요? (What's in this PR?)**

- eslint 설정 파일 삭제 이유: 여러 변수에 대하여 선언되지 않았다고 하는 번거로운 에러 발생, 문제가 없음에도 경고가 너무 많이 나와요
- 각자 eslint 확장을 사용해주세요

**리뷰**

- **gnxm37** 승인

<a id="pr-25"></a>

## 25. Feature/cookie

gnxm37 · 2025-05-31 작성 · 2025-06-01 병합 · 파일 4개 +90 −17 · [커밋 f087f27](https://github.com/c99-dev/AIssue/commit/f087f278e6fb13d93c35bc484d66d26100094c27)

**🧐 어떤 PR인가요? (What's in this PR?)**

- GitHub 로그아웃 및 연동 해제 시 인증/보안 처리 방식 개선
- 클라이언트에 노출되지 않는 HttpOnly 쿠키 기반의 토큰 관리로 보안 강화
- 로그아웃과 연동 해제 API의 역할 및 동작을 명확히 분리

**🖥️ Backend 작업 내용**

- [x] githubAccessToken을 서버에서만 접근 가능한 HttpOnly 쿠키로 관리하도록 변경
- [x] 로그아웃 시 쿠키 삭제 및 GitHub 액세스 토큰 철회 처리 구현
- [x] 연동 해제(disconnectGithubApp)와 로그아웃(logoutGithub) API 로직 분리 및 함수 구조 개선
- [x] 인증 미들웨어(authenticate) 적용으로 인증 절차 강화

**리뷰**

- **c99-dev** 승인

<a id="pr-26"></a>

## 26. Feature/refresh token handling

gnxm37 · 2025-06-01 작성 · 2025-06-01 병합 · 파일 9개 +263 −167 · [커밋 21df829](https://github.com/c99-dev/AIssue/commit/21df829aa5ec37c6a24d55c8c9e0bbc7ada826fd)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 인증 및 보안 처리 방식 전면 개선: HttpOnly 쿠키 기반 토큰 관리로 보안 강화
- 로그아웃, 연동 해제, 계정 삭제 API의 역할 및 인증 흐름 명확화
- 모든 API 요청에서 accessToken 기반 인증 일관성 적용

**🖥️ Backend 작업 내용**

- [x] githubAccessToken을 서버에서만 접근 가능한 HttpOnly 쿠키로 관리
- [x] 로그아웃 시 쿠키 삭제 및 GitHub 액세스 토큰 철회 처리 구현
- [x] 연동 해제(disconnectGithubApp)와 로그아웃(logoutGithub) API 로직 분리 및 함수 구조 개선
- [x] 인증 미들웨어(authenticate) 적용으로 인증 절차 강화
- [x] refreshToken 해시값 DB 저장 및 만료/삭제 로직 개선

**리뷰**

- **c99-dev** 승인: LGTM!

<a id="pr-27"></a>

## 27. Feature/analyze-repository

c99-dev · 2025-06-01 작성 · 2025-06-02 병합 · 파일 12개 +2699 −100 · [커밋 0699b76](https://github.com/c99-dev/AIssue/commit/0699b761beac5564649eeed05aaf1ad0ef239106)

**🧐 어떤 PR인가요? (What's in this PR?)**

- react의 mock 데이터 대신 실제로 dashboard, repository 페이지들이 동작하도록 구현
- 분석하는 일련의 과정을 react -> express -> flask 흐름을 가지도록 구현

**🖥️ Backend 작업 내용**

- [x] internalController.js에서 분석 완료 처리 시 사용자 ID를 포함한 요청 데이터 로깅 및 검증 로직 추가
- [x] repositoryController.js에서 README 요약을 백그라운드에서 처리하도록 개선하고, Description 번역 로직 추가
- [x] flaskService.js에서 사용자 ID를 포함한 인덱싱 요청 기능 추가 및 README 요약 요청 기능 개선
- [x] validators.js에서 저장소 크기 검증 로직 제거 및 언어 크기 검증 로직 수정
- [x] routes/repositoryRoute.js에서 컨트롤러 메서드 통합 및 코드 정리
- [x] Repository.js 모델에서 README 요약 필드 추가 및 관련 업데이트 로직 개선

**리뷰**

- **Pracrobo** 승인

<a id="pr-28"></a>

## 28. refactor(auth): 로그아웃 비동기 후처리 및 에러 핸들링 주석 개선

gnxm37 · 2025-06-02 작성 · 2025-06-03 병합 · 파일 4개 +61 −54 · [커밋 1d395f7](https://github.com/c99-dev/AIssue/commit/1d395f70b334eeb56bbd166511f2eb90a55f48db)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 로그아웃 시 DB 및 외부 연동 정리를 비동기로 처리하여 사용자 경험(UX) 개선
- 비동기 처리에서 에러 발생 시 주석을 명확하게 수정

**🖥️ Backend 작업 내용**

- [x] 로그아웃 시 쿠키 삭제 후 DB/외부 연동 정리를 비동기로 처리
- [x] 비동기 처리 "UX적으로 빠른 로그아웃" 주석 추가

**리뷰**

- **c99-dev** 승인

<a id="pr-29"></a>

## 29. Feature/chatbot

gnxm37 · 2025-06-05 작성 · 2025-06-08 병합 · 파일 22개 +973 −759 · [커밋 31cd50e](https://github.com/c99-dev/AIssue/commit/31cd50e17316fa10255014482b04db08a50d98b1)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 챗봇 기능 1차 구현 및 API/DB camelCase 네이밍 통일
- 프론트엔드에서 입력한 메시지를 DB에 저장하고, UI에 바로 반영하는 로직 구현

**🖥️ Backend 작업 내용**

- [x] 챗봇 대화 및 메시지 모델/컨트롤러 구현 및 SQL 쿼리 models/ChatBot.js로 분리
- [x] 메시지 저장 API를 GET에서 POST 방식으로 변경 및 req.body 파싱 적용
- [x] DB 컬럼명(snake_case)과 API 파라미터(camelCase) 매핑 처리
- [x] user_id, sender_type 등 컬럼명 일치 및 파라미터 검증 강화
- [x] 메시지 목록 조회 시 message_id, conversation_id, sender_type, content, timestamp 모두 반환
- [x] 코드 전체적으로 camelCase와 네이밍 컨벤션 통일

**리뷰**

- **c99-dev** 승인

<a id="pr-30"></a>

## 30. Feature/analyze-repo

c99-dev · 2025-06-05 작성 · 2025-06-05 병합 · 파일 4개 +109 −27 · [커밋 08a4d9d](https://github.com/c99-dev/AIssue/commit/08a4d9d28393358699790d09f8801e524a522599)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 라이선스 정보가 우리 DB에 없을 경우 아예 서버가 멈추던 것을 예외처리를 통하여 개선

**🖥️ Backend 작업 내용**

- [x] GLP 3.0 일반 라이선스 dml에 추가
- [x] DB에 없는 라이선스는 null 값을 넣어서 정보가 없다고 출력하여 다른 작업이 정상적으로 마무리 될 수 있도록 개선

**리뷰**

- **gnxm37** 승인

<a id="pr-31"></a>

## 31. feature: sse 라우트 연결 및 sse 로직 추가, notifcation controller 및 user정보 조회 추가

Pracrobo · 2025-06-07 작성 · 2025-06-07 병합 · 파일 5개 +161 −11 · [커밋 7d80abb](https://github.com/c99-dev/AIssue/commit/7d80abbf909a690de58202741679645cc026b65d)

**🧐 어떤 PR인가요? (What's in this PR?)**

- sse 라우트 연결 및 sse 로직 추가
- DB에서 user정보 가져오는 로직 추가

**🖥️ Backend 작업 내용**

- [x] sse 라우트 연결 및 sse 로직 추가
- [x] DB에서 user정보 가져오는 로직 추가

**리뷰**

- **gnxm37** 승인

<a id="pr-32"></a>

## 32. fix: file name change

gnxm37 · 2025-06-08 작성 · 2025-06-08 병합 · 파일 1개 +1 −1 · [커밋 7780a12](https://github.com/c99-dev/AIssue/commit/7780a12693bbee51c8bd46be06d7ea3c07125ef0)

**🧐 어떤 PR인가요? (What's in this PR?)**

- chatbotController파일이름 수정 -> chatBotController

**🖥️ Backend 작업 내용**

- [x] 파일이름 수정

<a id="pr-33"></a>

## 33. refactor: DB 시간대가 Asia/Seoul로 맞춰져 있어 사용자 날짜/시간 변환 로직 및 9시간 보정 코드 제거

gnxm37 · 2025-06-08 작성 · 2025-06-09 병합 · 파일 1개 +11 −12 · [커밋 d00ecd0](https://github.com/c99-dev/AIssue/commit/d00ecd090e8577a312a8f290f773ad0722015740)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사용자 날짜/시간 변환 로직 및 9시간 보정 코드 제거

**🖥️ Backend 작업 내용**

- [x] DB 시간대가 Asia/Seoul로 맞춰져 있어 사용자 날짜/시간 변환 로직 및 9시간 보정 코드 제거

<a id="pr-34"></a>

## 34. 여러 저장소의 이슈 조회 및 AI 분석 기능 추가

c99-dev · 2025-06-09 작성 · 2025-06-09 병합 · 파일 12개 +1340 −48 · [커밋 4971ad6](https://github.com/c99-dev/AIssue/commit/4971ad64c8110917a70e2371168e0f6d63230e5c)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 여러 저장소의 이슈를 조회하고 최근 본 이슈를 관리하는 기능을 추가
-  데이터베이스 스키마를 업데이트하여 관련 정보를 저장

**🖥️ Backend 작업 내용**

- [x] 이슈 상세 조회에 댓글 및 AI 분석 기능을 통합
- [x] GitHub API와의 연동을 통해 저장소 및 이슈 분석을 구현

<a id="pr-35"></a>

## 35. feat: 저장소 분석 시 열린 이슈 수 로깅 추가

c99-dev · 2025-06-09 작성 · 2025-06-10 병합 · 파일 1개 +3 −0 · [커밋 8e1ca41](https://github.com/c99-dev/AIssue/commit/8e1ca41811ecfe4ef9210a9e24c3059ba696dc71)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 분석 중 열린 이슈의 수를 로깅하여 디버깅 및 모니터링

<a id="pr-36"></a>

## 36. 저장소 컨텍스트 기반 질문 답변 기능 추가 및 CONTRIBUTING 파일명 감지 로직 구현

c99-dev · 2025-06-09 작성 · 2025-06-10 병합 · 파일 6개 +265 −11 · [커밋 6945a02](https://github.com/c99-dev/AIssue/commit/6945a022780564cc4b221c0b8ca3abbb9a5d89e6)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 저장소 컨텍스트 기반 질문 답변 기능 추가 및 CONTRIBUTING 파일명 감지 로직 구현

**🖥️ Backend 작업 내용**

- [x] 저장소 컨텍스트 기반 질문 답변 기능 추가
- [x] CONTRIBUTING 파일명 감지 로직 구현

<a id="pr-37"></a>

## 37. 라이선스 정보 조회 기능 및 코드 정리 추가

c99-dev · 2025-06-10 작성 · 2025-06-10 병합 · 파일 7개 +5445 −73 · [커밋 d391521](https://github.com/c99-dev/AIssue/commit/d391521d466fe8037d56850e6023d09f1bb1eb46)

**🧐 어떤 PR인가요? (What's in this PR?)**

- SPDX 기준 라이센스 정보를 추가하고, 라이선스 정보 조회 기능을 구현

**🖥️ Backend 작업 내용**

- [x] licenseData.sql 파일 생성
- [x] license 정보를 react로 보내도록 구현

<a id="pr-38"></a>

## 38. refactor: 코드 정리를 위한 변수 선언 및 오류 메시지 개선

c99-dev · 2025-06-10 작성 · 2025-06-10 병합 · 파일 2개 +19 −16 · [커밋 325ca81](https://github.com/c99-dev/AIssue/commit/325ca817157fdd17a3cc077b8936013e3797d17a)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 주석 몇개 지우고 error 내용 변경
- 코드 정리

<a id="pr-39"></a>

## 39. Feature/chatbot

gnxm37 · 2025-06-11 작성 · 2025-06-11 병합 · 파일 2개 +45 −19 · [커밋 4acc3e6](https://github.com/c99-dev/AIssue/commit/4acc3e6933ab611813191d546bbdcab66c92ef4d)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 챗봇 대화 맥락 전달 및 저장 방식 개선
- Express에서 messages 배열 전체를 Flask로 전달하도록 로직 수정

**🖥️ Backend 작업 내용**

- [x] 사용자의 모든 이전 질문/답변(messages)을 Flask로 전달하여 맥락 기반 답변 지원
- [x] messages가 없을 경우 기본 배열 생성 로직 추가
- [x] Flask 답변을 DB에 저장하고, 모든 대화 메시지 반환하도록 개선

**코드 의견**

- `controllers/chatBotController.js:87` **gnxm37**: Flask가 repo이름만을 원해 수정한 것입니다. 수정할 필요 없습니다.

  > Copilot: Splitting `fullName` by '/' and taking only the second segment removes the owner prefix; if Flask expects the full repository name (owner/repo), this will cause mismatches. Use `repoInfo.fullName` directly or include both segments.
  > ```suggestion
  >     const repoNameForFlask = repoInfo.fullName;
  > ```

<a id="pr-40"></a>

## 40. feature: DDL문 이메일 전송 여부 추가

Pracrobo · 2025-06-11 작성 · 2025-06-11 병합 · 파일 1개 +1 −0 · [커밋 2e8a125](https://github.com/c99-dev/AIssue/commit/2e8a125880d994ba3f5e1aa211fb09a29966cf79)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 이메일 전송 여부 DDL문 추가

<a id="pr-41"></a>

## 41. GitHub API 연동을 통한 이슈 댓글 조회 기능 추가 및 개선

c99-dev · 2025-06-11 작성 · 2025-06-11 병합 · 파일 10개 +781 −181 · [커밋 e6af6ec](https://github.com/c99-dev/AIssue/commit/e6af6eceed175128d429040ea4dde54addfb8df1)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 이슈 상세 조회에 GitHub API를 통해 댓글을 가져오는 기능 추가
- 관련 파일의 GitHub URL을 추가

**🖥️ Backend 작업 내용**

- [x] 댓글 데이터 react로 전달하는 로직 추가
- [x] github api를 통해 실제 댓글 데이터 가져오도록 개선
- [x] "관련 파일" 로직에 github URL 추가하여 실제 파일로 이동하도록 구현

<a id="pr-42"></a>

## 42. Feature/chatbot

gnxm37 · 2025-06-11 작성 · 2025-06-11 병합 · 파일 7개 +75 −21 · [커밋 4798bbe](https://github.com/c99-dev/AIssue/commit/4798bbe48304fa416709b5c89c87ad2f59fcbe40)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사용자의 월별 서비스 사용량(저장소 분석, AI 챗봇)을 추적하고 조회하는 백엔드 기능을 구현
- Free/Pro 플랜에 따른 기능 제한의 기반을 마련하고, 사용자가 자신의 현재 사용량을 확인
- DDL 수정

**🖥️ Backend 작업 내용**

- [x] 월별 사용량 조회 API 엔드포인트 개발
- [x] DB에서 월별 사용량을 조회하는 모델 함수 구현
- [x] 서비스 사용 시 월별 카운트를 증가시키는 로직 추가
- [x] DDL 수정: users 테이블에 월별 사용량 추적 컬럼 추가

<a id="pr-43"></a>

## 43. Feature/email-notification

Pracrobo · 2025-06-11 작성 · 2025-06-11 병합 · 파일 9개 +549 −15 · [커밋 5beada4](https://github.com/c99-dev/AIssue/commit/5beada48f4ead4363f7923a1ee5b3335989e85d0)

**🧐 어떤 PR인가요? (What's in this PR?)**

- gmail 알림기능 구현

**🖥️ Backend 작업 내용**

- [x] Gmail API를 통해 요청을 보내고 응답을 받는다
- [x] nodemailer라는 라이브러리를 사용해서 transport 를 적용해 메세지를 작성한다.
- [x] DB에 email수신여부를 저장하고 읽는다(컬럼 is_email_notification)

<a id="pr-44"></a>

## 44. feature: .env.example email 관련 세팅 추가

Pracrobo · 2025-06-11 작성 · 2025-06-11 병합 · 파일 1개 +4 −0 · [커밋 9d22e03](https://github.com/c99-dev/AIssue/commit/9d22e03708c1b8030ef921aafd0b37013ca12e33)

**🧐 어떤 PR인가요? (What's in this PR?)**

- env email 관련 세팅 추가

<a id="pr-46"></a>

## 46. fix: 이메일 알림 기능 버그 개선 (이전 상태 조회 API 라우터 및 로직 추가)

Pracrobo · 2025-06-12 작성 · 2025-06-12 병합 · 파일 2개 +67 −29 · [커밋 1891ebb](https://github.com/c99-dev/AIssue/commit/1891ebbe867dd8c02ee51fca0f60a01dd0cdd0d4)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 이메일 알림 기능 버그 개선 (이전 상태 조회 API 라우터 및 로직 추가)

**🖥️ Backend 작업 내용**

- [x] email 알림 기능 상태 조회 API 추가
- [x] email 알림 DB 저장 조회 로직 추가

<a id="pr-49"></a>

## 49. fix: 플라스크 API 요청 타임아웃을 5분으로 증가

c99-dev · 2025-06-13 작성 · 2025-06-13 병합 · 파일 1개 +7 −7 · [커밋 e146ebc](https://github.com/c99-dev/AIssue/commit/e146ebcac474b85417f84a7ce11554e46b9c357d)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 플라스크 API 요청 타임아웃을 5분으로 증가

<a id="pr-50"></a>

## 50. Feature/chatbot

gnxm37 · 2025-06-15 작성 · 2025-06-15 병합 · 파일 4개 +49 −3 · [커밋 4f4f3d2](https://github.com/c99-dev/AIssue/commit/4f4f3d22604fb159a29ddc9bc81f8e529df74450)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 사용량(챗봇 메시지, 저장소 분석) 제한 로직 중복 호출 및 변수 선언 중복 수정
- 무료/Pro 플랜별 사용량 제한 조건 코드 정리 및 중복 제거

**🖥️ Backend 작업 내용**

- [x] UserModel.getMonthlyUsageByUserId(userId) 중복 호출 제거
- [x] 챗봇 메시지/저장소 분석 한도 체크 로직 중복 선언 제거 및 코드 정리
- [x] 무료/Pro 플랜별 한도 조건 분기 명확화

<a id="pr-51"></a>

## 51. CONTRIBUTING.md 파일 작성

Pracrobo · 2025-06-15 작성 · 2025-06-15 병합 · 파일 1개 +140 −0 · [커밋 9d4852f](https://github.com/c99-dev/AIssue/commit/9d4852f7141dac1d4f5a9c24e2eeebc691db47c1)

**🧐 어떤 PR인가요? (What's in this PR?)**

- CONTRIBUTING.md 파일 작성

<a id="pr-52"></a>

## 52. README.md 파일 업데이트 및 내용 추가

c99-dev · 2025-06-15 작성 · 2025-06-15 병합 · 파일 1개 +54 −1 · [커밋 f32c049](https://github.com/c99-dev/AIssue/commit/f32c049ad23b11f5787af4835959bbfb7d6faba3)

**🧐 어떤 PR인가요? (What's in this PR?)**

- AIssue 백엔드 서버에 대한 설명과 실행 방법, 주요 기능, 기술 스택, 프로젝트 구조 및 기여 방법을 추가하여 문서를 개선

<a id="pr-53"></a>

## 53. Update README.md

c99-dev · 2025-06-15 작성 · 2025-06-15 병합 · 파일 1개 +1 −1 · [커밋 7f30b0d](https://github.com/c99-dev/AIssue/commit/7f30b0de91a8f22897c6de0b1ba6d27a3a5e4256)

**🧐 어떤 PR인가요? (What's in this PR?)**

- README.md 문구 수정

<a id="pr-54"></a>

## 54. Create LICENSE

c99-dev · 2025-06-16 작성 · 2025-06-16 병합 · 파일 1개 +201 −0 · [커밋 130ed96](https://github.com/c99-dev/AIssue/commit/130ed9613f8c6762c7a245c362d9b2d896e054af)

**🧐 어떤 PR인가요? (What's in this PR?)**

- 테스트 라이선스 생성 및 추가

<a id="pr-55"></a>

## 55. Update README.md

c99-dev · 2025-06-16 작성 · 2025-06-16 병합 · 파일 1개 +0 −4 · [커밋 26772aa](https://github.com/c99-dev/AIssue/commit/26772aac906b88c686e29416adbcb8edaf6f3bfa)

**🧐 어떤 PR인가요? (What's in this PR?)**

- Readme 라이선스 부분 수정

<a id="pr-56"></a>

## 56. fix: CONTRIBUTING.md master -> main으로 수정

Pracrobo · 2025-06-16 작성 · 2025-06-16 병합 · 파일 1개 +10 −10 · [커밋 aa8fdd1](https://github.com/c99-dev/AIssue/commit/aa8fdd1a4baa05908dd1e10605638afb10bc4949)

**🧐 어떤 PR인가요? (What's in this PR?)**

- CONTRIBUTING.md master -> main으로 수정
- CONTRIBUTING.md 링크 생성

<a id="pr-57"></a>

## 57. Update README.md

Pracrobo · 2025-06-16 작성 · 2025-06-16 병합 · 파일 1개 +19 −15 · [커밋 d372d88](https://github.com/c99-dev/AIssue/commit/d372d88ba6403d01613fdd33d542cc0218af4c6c)

**🧐 어떤 PR인가요? (What's in this PR?)**

- README 파일 수정

<a id="pr-58"></a>

## 58. docs: Mai-Nova 이전에 맞춰 저장소 링크 갱신

c99-dev · 2026-09-08 작성 · 2026-09-08 병합 · 파일 2개 +4 −4 · [커밋 4e067c5](https://github.com/c99-dev/AIssue/commit/4e067c5aa67e94d8cd24475a6986e05c44217822)

Mai-Nova 조직에서 c99-dev 개인 계정으로 저장소를 이전하면서 문서의 저장소 링크가 이전 주소를 가리키고 있었습니다. README와 기여 안내의 GitHub URL을 실제 개인 저장소 주소로 갱신합니다.

문서 URL 치환만 확인했으며 코드 변경은 없습니다. 당시 서버 사용 종료 확인에 따라 기존 자동 배포 workflow는 중지된 상태입니다.
