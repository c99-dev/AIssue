// GitHub의 REST와 GraphQL API를 부르고 실패를 화면이 구분할 수 있는 오류로 바꾼다.
import config from '../config.js';
import { AppError, notFound } from '../utils/errors.js';

const TIMEOUT_MS = 15_000;

export async function send(url, options) {
  try {
    return await fetch(url, {
      ...options,
      headers: { 'User-Agent': 'AIssue', ...options.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub에 연결하지 못했습니다.', {
      cause: error,
    });
  }
}

const errors = {
  unauthorized: () =>
    new AppError(
      401,
      'GITHUB_AUTH_REQUIRED',
      'GitHub 인증이 만료되었습니다. 다시 로그인해주세요.'
    ),
  notFound: () =>
    notFound(
      'GitHub에서 찾을 수 없습니다. 주소와 공개 여부를 확인해주세요.',
      'GITHUB_NOT_FOUND'
    ),
  rateLimited: () =>
    new AppError(
      429,
      'GITHUB_RATE_LIMIT_EXCEEDED',
      'GitHub API 사용 한도에 도달했습니다. 잠시 후 다시 시도해주세요.'
    ),
  forbidden: (cause) =>
    new AppError(
      403,
      'REPOSITORY_ACCESS_DENIED',
      '이 저장소를 읽을 권한이 없습니다. 조직에서 외부 앱의 접근을 막았을 수 있습니다.',
      { cause }
    ),
  failed: (cause) =>
    new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub 조회에 실패했습니다.', { cause }),
};

export function toError(response) {
  const { status, headers } = response;
  if (status === 401) return errors.unauthorized();
  if (status === 404 || status === 451) return errors.notFound();
  const isLimited =
    headers.get('x-ratelimit-remaining') === '0' || headers.has('retry-after');
  if (status === 429 || (status === 403 && isLimited)) return errors.rateLimited();
  if (status === 403) return errors.forbidden();
  return errors.failed(`GitHub 응답 ${status}`);
}

export async function get(path, accessToken) {
  const response = await send(`${config.github.apiUrl}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) throw toError(response);
  return response.json();
}

// 찾지 못한 항목은 null로 돌려준다. 없어도 되는 항목인지는 부른 쪽이 안다.
export async function query(text, variables, accessToken) {
  const response = await send(`${config.github.apiUrl}/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query: text, variables }),
  });
  if (!response.ok) throw toError(response);

  const { data, errors: found = [] } = await response.json();
  const failure = found.find((error) => error.type !== 'NOT_FOUND');
  if (failure?.type === 'RATE_LIMITED') throw errors.rateLimited();
  if (failure?.type === 'FORBIDDEN') throw errors.forbidden(failure.message);
  if (failure || !data) throw errors.failed(failure?.message);
  return data;
}

export function assertFound(item) {
  if (!item) throw errors.notFound();
  return item;
}
