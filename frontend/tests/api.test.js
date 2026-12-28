import { beforeEach, describe, expect, it, vi } from 'vitest';
import { onSessionExpired, request, setAccessToken } from '../src/services/api';

const json = (status, body) => new Response(JSON.stringify(body), { status });

const expired = () => json(401, { errorType: 'UNAUTHORIZED', message: '만료' });

// 요청 주소와 토큰을 보고 응답하는 가짜 서버
function stubServer(handler) {
  const fetchMock = vi.fn(async (url, options) =>
    handler(url.replace('/api', ''), options),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const countCalls = (fetchMock, path) =>
  fetchMock.mock.calls.filter(([url]) => url === `/api${path}`).length;

describe('API 요청', () => {
  const sessionExpired = vi.fn();

  beforeEach(() => {
    sessionExpired.mockReset();
    onSessionExpired(sessionExpired);
    setAccessToken('old');
  });

  it('토큰이 만료되면 갱신한 토큰으로 다시 요청한다', async () => {
    stubServer((path, { headers }) => {
      if (path === '/auth/token/refresh') {
        return json(200, { data: { accessToken: 'new', user: {} } });
      }
      return headers.Authorization === 'Bearer new'
        ? json(200, { data: 'ok' })
        : expired();
    });

    await expect(request('/account')).resolves.toBe('ok');
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('여러 요청이 동시에 만료돼도 한 번만 갱신한다', async () => {
    const fetchMock = stubServer((path, { headers }) => {
      if (path === '/auth/token/refresh') {
        return json(200, { data: { accessToken: 'new', user: {} } });
      }
      return headers.Authorization === 'Bearer new'
        ? json(200, { data: path })
        : expired();
    });

    await Promise.all(['/a', '/b', '/c'].map((path) => request(path)));
    expect(countCalls(fetchMock, '/auth/token/refresh')).toBe(1);
  });

  it('갱신할 수 없으면 로그아웃 상태로 바꾼다', async () => {
    const fetchMock = stubServer((path) =>
      path === '/auth/token/refresh'
        ? json(401, { errorType: 'SESSION_EXPIRED', message: '다시 로그인' })
        : expired(),
    );

    await expect(request('/account')).rejects.toMatchObject({
      errorType: 'SESSION_EXPIRED',
    });
    expect(sessionExpired).toHaveBeenCalledOnce();
    expect(countCalls(fetchMock, '/account')).toBe(1);
  });

  it('갱신 중 서버 오류가 나면 로그인 상태를 유지한다', async () => {
    stubServer((path) =>
      path === '/auth/token/refresh'
        ? json(500, { message: '서버 오류' })
        : expired(),
    );

    await expect(request('/account')).rejects.toMatchObject({ status: 500 });
    expect(sessionExpired).not.toHaveBeenCalled();
  });

  it('돌려줄 내용이 없는 응답은 null로 받는다', async () => {
    stubServer(() => new Response(null, { status: 204 }));
    await expect(request('/auth/logout')).resolves.toBeNull();
  });

  it('서버가 보낸 오류 종류와 문구를 그대로 전달한다', async () => {
    stubServer(() =>
      json(429, {
        errorType: 'USAGE_LIMIT_EXCEEDED',
        message: '오늘 한도를 모두 썼습니다.',
      }),
    );

    await expect(request('/repositories/analyze')).rejects.toMatchObject({
      status: 429,
      errorType: 'USAGE_LIMIT_EXCEEDED',
      message: '오늘 한도를 모두 썼습니다.',
    });
  });

  it('JSON이 아닌 응답과 연결 실패도 읽을 수 있는 문구로 바꾼다', async () => {
    stubServer(() => new Response('<html>502</html>', { status: 502 }));
    await expect(request('/account')).rejects.toMatchObject({
      status: 502,
      message: expect.stringContaining('서버 오류'),
    });

    stubServer(() => {
      throw new TypeError('Failed to fetch');
    });
    await expect(request('/account')).rejects.toMatchObject({
      errorType: 'NETWORK_ERROR',
    });
  });
});
