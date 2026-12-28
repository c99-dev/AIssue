import { useEffect, useState } from 'react';
import { ThemeContext } from '../contexts/theme-context';

const STORAGE_KEY = 'theme';

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(
    () => localStorage.getItem(STORAGE_KEY) ?? 'light',
  );

  useEffect(() => {
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark =
        theme === 'dark' || (theme === 'system' && systemDark.matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    apply();
    // 시스템 테마를 따를 때는 화면을 켜 둔 채 바뀌어도 반영한다.
    systemDark.addEventListener('change', apply);
    return () => systemDark.removeEventListener('change', apply);
  }, [theme]);

  const changeTheme = (value) => {
    localStorage.setItem(STORAGE_KEY, value);
    setTheme(value);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme: changeTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
