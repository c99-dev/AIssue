import config from '../config.js';
import AuthService, { SESSION_TTL_MS } from '../services/authService.js';

const STATE_TTL_MS = 10 * 60 * 1000;

const cookieOptions = {
  httpOnly: true,
  secure: config.secureCookies,
  sameSite: 'lax',
  path: '/',
};

function clearSessionCookies(res) {
  // 설정할 때와 옵션이 같아야 브라우저가 지운다.
  res.clearCookie('githubAccessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}

// GitHub 로그인 화면으로 보낸다.
function login(req, res) {
  const { state, url } = AuthService.createLoginRequest();
  res.cookie('oauthState', state, { ...cookieOptions, maxAge: STATE_TTL_MS });
  res.redirect(url);
}

// 화면이 GitHub에서 받은 code와 state로 로그인을 마친다.
async function callback(req, res) {
  res.clearCookie('oauthState', cookieOptions);
  const session = await AuthService.login({
    code: req.body?.code,
    state: req.body?.state,
    expectedState: req.cookies.oauthState,
  });

  const options = { ...cookieOptions, maxAge: SESSION_TTL_MS };
  res.cookie('githubAccessToken', session.githubAccessToken, options);
  res.cookie('refreshToken', session.refreshToken, options);
  res.json({
    success: true,
    accessToken: session.accessToken,
    user: session.user,
  });
}

async function refreshAccessToken(req, res) {
  const session = await AuthService.refresh(req.cookies.refreshToken);
  res.json({ success: true, ...session });
}

// access token이 만료돼도 로그아웃할 수 있게 쿠키만 사용한다.
async function logout(req, res) {
  clearSessionCookies(res);
  await AuthService.logout(req.cookies);
  res.json({ success: true, message: '로그아웃했습니다.' });
}

async function unlink(req, res) {
  await AuthService.unlink(req.cookies);
  clearSessionCookies(res);
  res.json({ success: true, message: 'GitHub 연동을 해제했습니다.' });
}

async function deleteAccount(req, res) {
  await AuthService.deleteAccount({
    userId: req.user.userId,
    githubAccessToken: req.cookies.githubAccessToken,
  });
  clearSessionCookies(res);
  res.json({ success: true, message: '계정을 삭제했습니다.' });
}

export default {
  login,
  callback,
  refreshAccessToken,
  logout,
  unlink,
  deleteAccount,
};
