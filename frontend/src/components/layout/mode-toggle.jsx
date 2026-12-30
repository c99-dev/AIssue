import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button } from '../ui/button';

// 처음 테마는 public/theme.js가 정한다. 고르기 전에는 기기 설정을 따른다.
export function ModeToggle() {
  const root = document.documentElement;
  const [isDark, setIsDark] = useState(() => root.classList.contains('dark'));
  const Icon = isDark ? Moon : Sun;

  const toggle = () => {
    root.classList.toggle('dark', !isDark);
    localStorage.setItem('theme', isDark ? 'light' : 'dark');
    setIsDark(!isDark);
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={isDark ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'}
      onClick={toggle}
    >
      <Icon className="h-5 w-5" />
    </Button>
  );
}
