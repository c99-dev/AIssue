import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModeToggle } from '../src/components/layout/mode-toggle';

const root = document.documentElement;
const isDark = () => root.classList.contains('dark');
const themeScript = readFileSync('public/theme.js', 'utf8');

// 화면을 여는 순간을 흉내 낸다. 테마를 먼저 정하고 버튼을 그린다.
function openPage({ savedTheme, prefersDark }) {
  if (savedTheme) localStorage.setItem('theme', savedTheme);
  vi.stubGlobal('matchMedia', () => ({ matches: prefersDark }));
  new Function(themeScript)();
  render(<ModeToggle />);
}

afterEach(cleanup);

beforeEach(() => {
  localStorage.clear();
  root.classList.remove('dark');
});

describe('ModeToggle', () => {
  it('고른 적이 없으면 기기 설정을 따른다', () => {
    openPage({ prefersDark: true });

    expect(isDark()).toBe(true);
    expect(localStorage.getItem('theme')).toBeNull();
  });

  it('고른 테마는 기기 설정보다 먼저다', () => {
    openPage({ savedTheme: 'light', prefersDark: true });

    expect(isDark()).toBe(false);
  });

  it('누르면 바로 바꾸고 기억한다', () => {
    openPage({ prefersDark: false });

    fireEvent.click(screen.getByRole('button', { name: '다크 모드로 바꾸기' }));
    expect(isDark()).toBe(true);
    expect(localStorage.getItem('theme')).toBe('dark');

    fireEvent.click(
      screen.getByRole('button', { name: '라이트 모드로 바꾸기' }),
    );
    expect(isDark()).toBe(false);
    expect(localStorage.getItem('theme')).toBe('light');
  });
});
