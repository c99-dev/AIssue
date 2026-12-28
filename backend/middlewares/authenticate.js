import { expressjwt } from 'express-jwt';
import config from '../config.js';
import AuthService from '../services/authService.js';
import { AppError } from '../utils/errors.js';
import { isSameToken } from '../utils/tokenUtils.js';

// Authorization 헤더의 access token을 검증해 req.user에 넣는다.
// 주소에 넣은 토큰은 접근 로그와 방문 기록에 남으므로 받지 않는다.
export const authenticate = expressjwt({
  secret: config.jwtSecret,
  algorithms: ['HS256'],
  requestProperty: 'user',
});

// EventSource는 헤더를 보낼 수 없어 알림 연결은 로그인 쿠키로 확인한다.
export async function authenticateByCookie(req, res, next) {
  req.user = await AuthService.findSessionUser(req.cookies.refreshToken);
  next();
}

// 사용자의 GitHub 토큰은 HttpOnly 쿠키로만 받는다.
export function requireGithubToken(req, res, next) {
  req.githubAccessToken = req.cookies.githubAccessToken;
  if (!req.githubAccessToken) {
    throw new AppError(
      401,
      'GITHUB_AUTH_REQUIRED',
      'GitHub 인증이 만료되었습니다. 다시 로그인해주세요.'
    );
  }
  next();
}

// Flask 분석 서버만 호출할 수 있는 API
export function requireInternalToken(req, res, next) {
  if (!isSameToken(req.get('X-Internal-Token'), config.internalApiToken)) {
    throw new AppError(401, 'UNAUTHORIZED', '인증이 필요합니다.');
  }
  next();
}
