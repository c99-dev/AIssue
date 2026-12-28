import { useCallback, useEffect, useState } from 'react';
import { NotificationContext } from '../contexts/notification-context';
import { API_BASE_URL } from '../services/api';

const STORAGE_KEY = 'browserNotification';

const isSupported = 'Notification' in window;

function showNotification({ type, title, message, repoId }) {
  if (type !== 'analysis_complete' && type !== 'analysis_failed') return;

  const notification = new Notification(title, {
    body: message,
    tag: `analysis-${repoId}`,
  });
  notification.onclick = () => window.focus();
}

// 저장소 분석이 끝나면 브라우저 알림을 띄운다. 사용자가 켰을 때만 서버에 연결한다.
export function NotificationProvider({ children }) {
  const [isEnabled, setIsEnabled] = useState(
    () =>
      isSupported &&
      Notification.permission === 'granted' &&
      localStorage.getItem(STORAGE_KEY) === 'on',
  );

  useEffect(() => {
    if (!isEnabled) return;
    // 연결이 끊기면 브라우저가 알아서 다시 연결한다.
    const events = new EventSource(`${API_BASE_URL}/notification/stream`);
    events.onmessage = (event) => showNotification(JSON.parse(event.data));
    return () => events.close();
  }, [isEnabled]);

  // 켤 때 브라우저 권한을 요청하고, 실제로 켜졌는지를 돌려준다.
  const setEnabled = useCallback(async (enabled) => {
    const isGranted =
      enabled && (await Notification.requestPermission()) === 'granted';
    localStorage.setItem(STORAGE_KEY, isGranted ? 'on' : 'off');
    setIsEnabled(isGranted);
    return isGranted;
  }, []);

  return (
    <NotificationContext.Provider
      value={{ isSupported, isEnabled, setEnabled }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
