import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from '../contexts/auth-context';
import { onSessionExpired, setAccessToken } from '../services/api';
import authService from '../services/authService';

// 로그인한 적이 있는 브라우저에서만 로그인 상태를 확인한다. 인증에는 쓰지 않는다.
const LOGGED_IN_KEY = 'loggedIn';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(LOGGED_IN_KEY);
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    onSessionExpired(clearSession);
    if (!localStorage.getItem(LOGGED_IN_KEY)) {
      setChecking(false);
      return;
    }
    authService
      .refresh()
      .then(setUser)
      .catch((error) => {
        if (error.status === 401) clearSession();
      })
      .finally(() => setChecking(false));
  }, [clearSession]);

  const login = useCallback(async (code, state) => {
    const loggedInUser = await authService.finishLogin(code, state);
    localStorage.setItem(LOGGED_IN_KEY, 'true');
    setUser(loggedInUser);
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    clearSession();
  }, [clearSession]);

  if (checking) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout, clearSession }}>
      {children}
    </AuthContext.Provider>
  );
}
