import { API_BASE_URL, refreshSession, request, setAccessToken } from './api';

// 서버가 state를 만들어 GitHub 로그인 화면으로 보낸다.
const LOGIN_URL = `${API_BASE_URL}/auth/github/login`;

async function finishLogin(code, state) {
  const session = await request('/auth/github/callback', {
    method: 'POST',
    body: { code, state },
  });
  setAccessToken(session.accessToken);
  return session.user;
}

const logout = () => request('/auth/logout', { method: 'POST' });
const unlink = () => request('/auth/unlink', { method: 'POST' });
const deleteAccount = () => request('/auth/delete', { method: 'DELETE' });

export default {
  LOGIN_URL,
  finishLogin,
  refresh: refreshSession,
  logout,
  unlink,
  deleteAccount,
};
