import jwt from 'jsonwebtoken';
import config from '../config.js';
import UserModel from '../models/User.js';
import { AppError, badRequest } from '../utils/errors.js';
import { generateToken, hashToken, isSameToken } from '../utils/tokenUtils.js';
import GithubApiService from './githubApiService.js';

const ACCESS_TOKEN_TTL = '15m';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// 로그인 요청마다 다른 state를 만들어 다른 사람이 시작한 로그인을 구분한다.
function createLoginRequest() {
  const { clientId, clientSecret, redirectUri, oauthUrl } = config.github;
  if (!clientId || !clientSecret) {
    throw new AppError(
      503,
      'SERVER_NOT_CONFIGURED',
      'GitHub 로그인이 아직 설정되지 않았습니다.'
    );
  }

  const state = generateToken();
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
  });
  // 공개 정보만 읽으므로 기본 권한이면 된다. 메일 알림을 켤 때만 주소를 요청한다.
  if (config.mail.enabled) params.set('scope', 'user:email');
  return { state, url: `${oauthUrl}/authorize?${params}` };
}

async function login({ code, state, expectedState }) {
  if (!isSameToken(state, expectedState)) {
    throw badRequest(
      '로그인 요청이 만료되었습니다. 다시 로그인해주세요.',
      'INVALID_OAUTH_STATE'
    );
  }
  if (typeof code !== 'string' || !code) {
    throw badRequest('GitHub 인증 코드가 필요합니다.', 'OAUTH_FAILED');
  }

  const githubAccessToken = await GithubApiService.getAccessToken(code);
  const profile = await GithubApiService.getUser(githubAccessToken);
  const email = config.mail.enabled
    ? await GithubApiService.getPrimaryEmail(githubAccessToken)
    : profile.email;

  const user = await UserModel.upsertGithubUser({
    githubId: profile.id,
    username: profile.login,
    email: email || null,
    avatarUrl: profile.avatar_url,
  });

  const refreshToken = generateToken();
  await UserModel.saveRefreshToken(
    user.userId,
    hashToken(refreshToken),
    new Date(Date.now() + SESSION_TTL_MS)
  );
  return { ...createSession(user), refreshToken, githubAccessToken };
}

// 화면에 줄 access token과 사용자 정보. isOwner는 표시에만 쓰고 권한은 서버가 다시 확인한다.
function createSession({ userId, username, avatarUrl, isOwner }) {
  return {
    accessToken: jwt.sign({ userId }, config.jwtSecret, {
      expiresIn: ACCESS_TOKEN_TTL,
    }),
    user: { username, avatarUrl, isOwner },
  };
}

// 로그인 쿠키의 주인을 찾는다.
async function findSessionUser(refreshToken) {
  const user = refreshToken
    ? await UserModel.findByRefreshToken(hashToken(refreshToken))
    : null;
  if (!user) {
    throw new AppError(
      401,
      'SESSION_EXPIRED',
      '로그인이 만료되었습니다. 다시 로그인해주세요.'
    );
  }
  return user;
}

async function refresh(refreshToken) {
  return createSession(await findSessionUser(refreshToken));
}

async function logout({ refreshToken, githubAccessToken }) {
  if (refreshToken) {
    await UserModel.clearRefreshToken(hashToken(refreshToken));
  }
  if (githubAccessToken) {
    await ignoreGithubFailure(GithubApiService.revokeToken(githubAccessToken));
  }
}

async function unlink({ refreshToken, githubAccessToken }) {
  await GithubApiService.revokeGrant(githubAccessToken);
  if (refreshToken) {
    await UserModel.clearRefreshToken(hashToken(refreshToken));
  }
}

async function deleteAccount({ userId, githubAccessToken }) {
  await UserModel.deleteUser(userId);
  if (githubAccessToken) {
    await ignoreGithubFailure(GithubApiService.revokeGrant(githubAccessToken));
  }
}

// 우리 쪽 로그아웃은 이미 끝났으므로 GitHub 취소 실패는 기록만 한다.
async function ignoreGithubFailure(request) {
  try {
    await request;
  } catch (error) {
    console.warn('GitHub 토큰 취소 실패:', error.message);
  }
}

export default {
  createLoginRequest,
  login,
  findSessionUser,
  refresh,
  logout,
  unlink,
  deleteAccount,
};
