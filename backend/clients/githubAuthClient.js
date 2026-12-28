// GitHub 로그인과 토큰 취소
import config from '../config.js';
import { badRequest } from '../utils/errors.js';
import { get, send, toError } from './githubApi.js';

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

const getUser = (accessToken) => get('/user', accessToken);

// 토큰 하나(token) 또는 앱 연동 전체(grant)를 GitHub에서 취소한다.
async function revoke(target, accessToken) {
  const { clientId, clientSecret, apiUrl } = config.github;
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await send(`${apiUrl}/applications/${clientId}/${target}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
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

export default { getAccessToken, getUser, revoke, tryRevoke };
