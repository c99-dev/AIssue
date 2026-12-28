import config from '../config.js';

// 로그인 쿠키는 스크립트가 읽을 수 없게 하고, 다른 사이트에서 보낸 요청에는 넣지 않는다.
export const cookieOptions = {
  httpOnly: true,
  secure: config.secureCookies,
  sameSite: 'lax',
  path: '/',
};

export function setSessionCookies(res, { githubAccessToken, refreshToken }, maxAge) {
  res.cookie('githubAccessToken', githubAccessToken, { ...cookieOptions, maxAge });
  res.cookie('refreshToken', refreshToken, { ...cookieOptions, maxAge });
}

// 설정할 때와 옵션이 같아야 브라우저가 지운다.
export function clearSessionCookies(res) {
  res.clearCookie('githubAccessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}
