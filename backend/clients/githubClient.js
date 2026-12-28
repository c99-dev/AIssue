import config from '../config.js';
import { AppError, badRequest, notFound } from '../utils/errors.js';

const TIMEOUT_MS = 15_000;
const ISSUES_PER_PAGE = 100;
const MAX_ISSUE_PAGES = 5;

async function send(url, options) {
  try {
    return await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    throw new AppError(502, 'GITHUB_UNAVAILABLE', 'GitHub에 연결하지 못했습니다.', {
      cause: error,
    });
  }
}

// GitHub API 응답 코드를 화면이 구분할 수 있는 오류로 바꾼다.
function toError(response) {
  if (response.status === 401) {
    return new AppError(
      401,
      'GITHUB_AUTH_REQUIRED',
      'GitHub 인증이 만료되었습니다. 다시 로그인해주세요.'
    );
  }
  if (response.status === 404 || response.status === 451) {
    return notFound(
      'GitHub에서 찾을 수 없습니다. 주소와 공개 여부를 확인해주세요.',
      'REPOSITORY_NOT_FOUND'
    );
  }
  if (
    response.status === 429 ||
    (response.status === 403 &&
      (response.headers.get('x-ratelimit-remaining') === '0' ||
        response.headers.has('retry-after')))
  ) {
    return new AppError(
      429,
      'GITHUB_RATE_LIMIT_EXCEEDED',
      'GitHub API 사용 한도에 도달했습니다. 잠시 후 다시 시도해주세요.'
    );
  }
  if (response.status === 403) {
    return new AppError(
      403,
      'REPOSITORY_ACCESS_DENIED',
      '저장소에 접근할 권한이 없습니다.'
    );
  }
  return new AppError(
    502,
    'GITHUB_UNAVAILABLE',
    `GitHub 조회에 실패했습니다. (${response.status})`
  );
}

async function get(path, accessToken) {
  const response = await send(`${config.github.apiUrl}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'AIssue',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!response.ok) throw toError(response);
  return response.json();
}

// 파일이 없는 경우만 null로 바꾸고 다른 오류는 그대로 알린다.
async function getOrNull(path, accessToken) {
  try {
    return await get(path, accessToken);
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

// OAuth 인증 코드를 사용자 토큰으로 바꾼다.
async function getAccessToken(code) {
  const { clientId, clientSecret, redirectUri, oauthUrl } = config.github;
  const response = await send(`${oauthUrl}/access_token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code,
    }),
  });
  // 코드가 잘못되면 GitHub은 200과 함께 error 필드를 돌려준다.
  const data = response.ok ? await response.json() : {};
  if (!data.access_token) {
    throw badRequest(
      'GitHub 로그인이 만료되었거나 취소되었습니다. 다시 로그인해주세요.',
      'OAUTH_FAILED'
    );
  }
  return data.access_token;
}

async function getUser(accessToken) {
  return get('/user', accessToken);
}

async function getPrimaryEmail(accessToken) {
  const emails = await get('/user/emails', accessToken);
  return emails.find((item) => item.primary && item.verified)?.email ?? null;
}

async function getRepository(owner, name, accessToken) {
  const data = await get(`/repos/${owner}/${name}`, accessToken);
  return {
    githubRepoId: data.id,
    fullName: data.full_name,
    description: data.description?.trim() || null,
    htmlUrl: data.html_url,
    defaultBranch: data.default_branch,
    licenseSpdxId: data.license?.spdx_id ?? null,
    star: data.stargazers_count,
    fork: data.forks_count,
    openCount: data.open_issues_count,
    // GitHub은 KB 단위로 알려 준다.
    sizeMb: data.size / 1024,
    isPrivate: data.private,
    isArchived: data.archived,
    isDisabled: data.disabled,
  };
}

async function getLanguages(fullName, accessToken) {
  const data = await get(`/repos/${fullName}/languages`, accessToken);
  const total = Object.values(data).reduce((sum, bytes) => sum + bytes, 0);
  return Object.entries(data).map(([name, bytes]) => ({
    name,
    bytes,
    percentage: total > 0 ? (bytes / total) * 100 : 0,
  }));
}

async function getReadmePath(fullName, accessToken) {
  const data = await getOrNull(`/repos/${fullName}/readme`, accessToken);
  return data?.path ?? null;
}

async function getLicensePath(fullName, accessToken) {
  const data = await getOrNull(`/repos/${fullName}/license`, accessToken);
  return data?.path ?? null;
}

function toIssue(data) {
  return {
    githubIssueId: data.id,
    githubIssueNumber: data.number,
    title: data.title,
    body: data.body ?? '',
    // 탈퇴한 사용자의 이슈에는 작성자가 없다.
    author: data.user?.login ?? null,
    state: data.state,
    labels: data.labels.map(({ name, color }) => ({ name, color: `#${color}` })),
    htmlUrl: data.html_url,
    createdAt: new Date(data.created_at),
    updatedAt: new Date(data.updated_at),
  };
}

// 열린 이슈를 최신순으로 가져온다. isComplete가 true면 빠진 이슈가 없다.
async function getOpenIssues(fullName, accessToken) {
  const issues = [];
  for (let page = 1; page <= MAX_ISSUE_PAGES; page += 1) {
    const items = await get(
      `/repos/${fullName}/issues?state=open&per_page=${ISSUES_PER_PAGE}&page=${page}`,
      accessToken
    );
    // 이슈 API는 PR도 함께 돌려준다.
    issues.push(...items.filter((item) => !item.pull_request).map(toIssue));
    if (items.length < ISSUES_PER_PAGE) return { issues, isComplete: true };
  }
  return { issues, isComplete: false };
}

async function getIssueComments(fullName, issueNumber, accessToken) {
  const comments = await get(
    `/repos/${fullName}/issues/${issueNumber}/comments?per_page=100`,
    accessToken
  );
  return comments.map((comment) => ({
    commentId: comment.id,
    author: comment.user?.login ?? null,
    body: comment.body ?? '',
    createdAt: comment.created_at,
  }));
}

// 토큰 하나(token) 또는 앱 연동 전체(grant)를 GitHub에서 취소한다.
async function revoke(target, accessToken) {
  const { clientId, clientSecret, apiUrl } = config.github;
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await send(`${apiUrl}/applications/${clientId}/${target}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'AIssue',
      Authorization: `Basic ${credentials}`,
    },
    body: JSON.stringify({ access_token: accessToken }),
  });
  // 이미 취소된 토큰은 404 또는 422다.
  if (!response.ok && response.status !== 404 && response.status !== 422) {
    throw toError(response);
  }
}

// 이미 우리 쪽 처리를 끝낸 뒤에 부른다. 실패는 기록만 한다.
async function tryRevoke(target, accessToken) {
  try {
    await revoke(target, accessToken);
  } catch (error) {
    console.warn('GitHub 토큰 취소 실패:', error.message);
  }
}

export default {
  getAccessToken,
  getUser,
  getPrimaryEmail,
  getRepository,
  getLanguages,
  getReadmePath,
  getLicensePath,
  getOpenIssues,
  getIssueComments,
  revoke,
  tryRevoke,
};
