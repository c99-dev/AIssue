// 화면과 API는 같은 주소를 쓴다. 개발할 때는 Vite가 /api 요청을 Express로 넘긴다.
export const API_BASE_URL = '/api';

// 새로고침하면 로그인 쿠키로 다시 받으므로 브라우저 저장소에 두지 않는다.
let accessToken = null;
let refreshing = null;
let handleSessionExpired = () => {};

export class ApiError extends Error {
  constructor(status, errorType, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorType = errorType;
  }
}

export function setAccessToken(token) {
  accessToken = token;
}

export function onSessionExpired(handler) {
  handleSessionExpired = handler;
}

async function send(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body && { 'Content-Type': 'application/json' }),
        ...(accessToken && { Authorization: `Bearer ${accessToken}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      '서버에 연결하지 못했습니다. 네트워크 상태를 확인해주세요.',
    );
  }

  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw new ApiError(
    response.status,
    data?.errorType,
    data?.message ?? '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
  );
}

// 로그인 쿠키로 access token을 받는다. 여러 요청이 동시에 만료돼도 한 번만 부른다.
export function refreshSession() {
  refreshing ??= send('/auth/token/refresh', { method: 'POST' })
    .then((session) => {
      setAccessToken(session.accessToken);
      return session.user;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// access token이 만료됐으면 갱신하고 한 번 더 요청한다.
export async function request(path, options) {
  try {
    return await send(path, options);
  } catch (error) {
    if (error.errorType !== 'UNAUTHORIZED') throw error;
  }

  try {
    await refreshSession();
  } catch (error) {
    if (error.status === 401) handleSessionExpired();
    throw error;
  }
  return send(path, options);
}
