import authService, { SESSION_TTL_MS } from '../services/authService.js';
import { clearSessionCookies, cookieOptions, setSessionCookies } from '../utils/cookies.js';

const STATE_TTL_MS = 10 * 60 * 1000;

// GitHub 로그인 화면으로 보낸다.
function login(req, res) {
  const { state, url } = authService.createLoginRequest();
  res.cookie('oauthState', state, { ...cookieOptions, maxAge: STATE_TTL_MS });
  res.redirect(url);
}

// 화면이 GitHub에서 받은 code와 state로 로그인을 마친다.
async function finishLogin(req, res) {
  res.clearCookie('oauthState', cookieOptions);
  const { accessToken, user, ...tokens } = await authService.login({
    code: req.body?.code,
    state: req.body?.state,
    expectedState: req.cookies.oauthState,
  });
  setSessionCookies(res, tokens, SESSION_TTL_MS);
  res.json({ data: { accessToken, user } });
}

async function refresh(req, res) {
  res.json({ data: await authService.refresh(req.cookies.refreshToken) });
}

// access token이 만료돼도 로그아웃할 수 있게 쿠키만 사용한다.
async function logout(req, res) {
  clearSessionCookies(res);
  await authService.logout(req.cookies);
  res.sendStatus(204);
}

async function unlink(req, res) {
  await authService.unlink(req.cookies);
  clearSessionCookies(res);
  res.sendStatus(204);
}

export default { login, finishLogin, refresh, logout, unlink };
