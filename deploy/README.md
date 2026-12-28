# 배포

`https://aissue.c99-dev.com`은 OCI Ubuntu ARM 서버 한 대에서 Docker Compose로 실행합니다. 서버에 있던 nginx가 HTTPS를 맡고, 컨테이너는 서버 안(`127.0.0.1:8090`)에서만 접속할 수 있습니다.

```text
브라우저 → 서버 nginx(HTTPS) → web(화면, /api 전달) → backend(Express) → ai-server(Flask) → Gemini
                                                              └→ mysql
```

- MySQL은 `backend`만 접근할 수 있는 별도 네트워크에 둡니다.
- `ai-server`는 밖에서 접근할 수 없고 `backend`가 보내는 토큰을 확인합니다. 내려받은 코드를 메모리에 두고 함께 쓰므로 worker 하나와 thread 여러 개로 실행합니다.
- 컨테이너를 교체할 때 진행 중인 분석이 끝나기를 3분까지 기다립니다.

## 새 버전 배포

`main`에 푸시하면 [ci.yml](../.github/workflows/ci.yml)이 세 폴더의 검사와 전체 실행 확인을 마친 뒤 커밋 해시를 태그로 이미지를 만들어 GHCR에 올립니다. 이미지가 만들어지면 서버에서 [deploy.sh](deploy.sh)를 직접 실행합니다.

```bash
sudo /opt/aissue/deploy.sh <40자리 커밋 해시>
```

새 버전이 3분 안에 정상 응답하지 않으면 이전 버전으로 되돌립니다.

이미지는 공개되어 있어 서버가 로그인 없이 받습니다. 비밀값은 이미지에 넣지 않고 서버의 `.env`로만 줍니다.

### 자동 배포(지금은 사용하지 않음)

CI에는 서버에서 `deploy.sh`까지 실행하는 단계도 있지만 꺼 두었습니다. 켜려면 아래 [서버 준비](#서버-준비)의 배포 계정을 만들고, `production` 환경에 다음 secret을 넣은 뒤 저장소 변수 `DEPLOY_ENABLED`를 `true`로 바꿉니다.

| 이름 | 값 |
|---|---|
| `DEPLOY_HOST` | 서버 주소 |
| `DEPLOY_KNOWN_HOSTS` | 서버의 SSH 공개 호스트 키 |
| `DEPLOY_KEY` | 이 배포에만 쓰는 SSH 개인키 |

## 서버 준비

1. `/opt/aissue`에 `compose.yml`, `deploy.sh`를 두고 `.env.example`을 `.env`로 복사해 값을 채웁니다. `.env`는 `chmod 600`으로 관리자만 읽게 합니다.
2. DNS A 레코드를 추가하고 `nginx.conf`의 80번 포트 부분을 먼저 설치해 certbot으로 인증서를 받은 다음, 443 부분까지 설치합니다. 적용하기 전에 항상 `nginx -t`로 검사합니다.
3. 자동 배포를 켤 때만 필요합니다. 배포 계정 `aissue-deploy`의 `authorized_keys`에는 정해진 명령만 실행하는 키를 등록합니다.

   ```text
   restrict,command="sudo /opt/aissue/deploy.sh \"$SSH_ORIGINAL_COMMAND\"" ssh-ed25519 ...
   ```

   계정을 `docker` 그룹에 넣으면 root와 같은 권한이 생기므로, sudo로 `deploy.sh` 하나만 허용합니다. `/opt/aissue`와 `deploy.sh`는 root만 고칠 수 있어야 합니다.

`compose.yml`, `deploy.sh`, `nginx.conf`는 `deploy.sh`를 실행해도 바뀌지 않습니다. 고쳤다면 서버에 직접 반영합니다.

## 운영

`.env`의 `OWNER_GITHUB_ID`에 운영자의 GitHub 사용자 번호를 적으면 그 계정만 횟수와 저장소 크기 제한 없이 쓸 수 있습니다. 번호는 `https://api.github.com/users/<이름>`의 `id`입니다.

사용자의 평생 횟수를 초기화하려면 서버에서 실행합니다.

```bash
cd /opt/aissue
sudo env TAG=$(cat current-tag) docker compose exec backend npm run usage:reset -- <GitHub 사용자 이름>
```

## 되돌리기와 백업

```bash
# 되돌리기: 돌아갈 커밋 해시를 지정한다
sudo /opt/aissue/deploy.sh <커밋 해시>

# 데이터베이스 백업
cd /opt/aissue
sudo env TAG=$(cat current-tag) docker compose exec -T mysql \
  sh -c 'mysqldump --no-tablespaces -u aissue -p"$MYSQL_PASSWORD" aissue' > backup.sql
```

테이블 구조는 배포할 때 `backend/database/migrations`에서 아직 실행하지 않은 파일만 번호 순서대로 실행합니다. 새 버전이 실패하면 이전 이미지로 돌아가므로, 이전 버전이 쓰는 열과 테이블은 같은 배포에서 지우지 않습니다. `ai-data` 볼륨에는 내려받은 코드와 임베딩, AI 사용 기록이 있습니다. 지워지면 코드와 임베딩은 다음 분석 때 다시 만들고, 사용 기록만 사라집니다.

## 로컬에서 전체 실행

```bash
cd deploy
cp .env.example .env   # SITE_URL=http://localhost:8090 과 비밀번호 세 개를 채운다
docker compose up --build
```
