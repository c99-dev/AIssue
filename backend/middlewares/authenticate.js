import { expressjwt } from 'express-jwt';
import config from '../config.js';
import userService from '../services/userService.js';
import { AppError } from '../utils/errors.js';

// Authorization 헤더의 access token을 검증해 req.user에 넣는다.
// 주소에 넣은 토큰은 접근 로그와 방문 기록에 남으므로 받지 않는다.
export const authenticate = expressjwt({
  secret: config.jwtSecret,
  algorithms: ['HS256'],
  requestProperty: 'user',
});

// 토큰에 적힌 값이 아니라 DB의 GitHub 사용자 번호로 운영자인지 확인한다.
export async function requireOwner(req, res, next) {
  const user = await userService.getUser(req.user.userId);
  if (!user.isOwner) {
    throw new AppError(403, 'FORBIDDEN', '운영자만 볼 수 있습니다.');
  }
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
