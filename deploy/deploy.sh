#!/usr/bin/env bash
# 서버에서 지정한 커밋의 이미지로 교체한다. 실패하면 이전 버전으로 돌아간다.
# 사용법: deploy.sh <40자리 커밋 해시>
set -euo pipefail

tag="${1:-}"
if [[ ! "$tag" =~ ^[0-9a-f]{40}$ ]]; then
  echo "커밋 해시 40자리가 필요합니다." >&2
  exit 2
fi

cd /opt/aissue
exec 9>deploy.lock
flock -n 9 || { echo "다른 배포가 진행 중입니다." >&2; exit 1; }

compose() {
  local version="$1"
  shift
  TAG="$version" docker compose "$@"
}

start() {
  compose "$1" up --detach --remove-orphans --wait --wait-timeout 180
}

previous="$(cat current-tag 2>/dev/null || true)"

# 처음 배포할 때 서버에서 직접 만든 이미지가 있으면 받지 않는다.
compose "$tag" pull --quiet --policy missing
compose "$tag" run --rm backend node database/setup.js

if start "$tag"; then
  echo "$tag" > current-tag
  echo "배포했습니다: $tag"
else
  compose "$tag" logs --tail 50 web backend ai-server >&2
  if [[ -n "$previous" ]]; then
    echo "이전 버전으로 되돌립니다: $previous" >&2
    start "$previous"
  fi
  exit 1
fi

# 되돌릴 때 쓸 이전 버전만 남기고 오래된 이미지를 지운다.
docker image ls --format '{{.Repository}}:{{.Tag}}' 'ghcr.io/c99-dev/aissue-*' \
  | grep -v -e ":$tag$" -e ":${previous:-$tag}$" \
  | xargs --no-run-if-empty docker image rm >/dev/null || true
