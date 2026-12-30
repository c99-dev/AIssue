import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import AnalysisResult from '../src/components/issue/analysis-result';
import { analysis } from './fixtures';

afterEach(cleanup);

const show = (changes) =>
  render(<AnalysisResult analysis={{ ...analysis, ...changes }} />);

it('파일을 고른 이유와 AI가 살펴본 과정을 보여 준다', () => {
  show({
    steps: [
      { type: 'search', target: 'column width' },
      { type: 'read', target: 'src/a.py:1-20' },
      { type: 'check', target: 'src/a.py' },
    ],
  });

  expect(screen.getByText('너비를 계산한다.')).toBeTruthy();
  expect(screen.getByText('AI가 살펴본 과정 (3단계)')).toBeTruthy();
  expect(screen.getByText('읽기: src/a.py:1-20')).toBeTruthy();
  expect(screen.getByText('수정안 확인: src/a.py')).toBeTruthy();
});

it('내용이 없는 항목은 제목도 보여 주지 않는다', () => {
  show();

  expect(
    screen.getAllByRole('heading').map((heading) => heading.textContent),
  ).toEqual(['요약', '원인', '해결 방향', '수정안', '관련 파일']);
  expect(screen.queryByText(/살펴본 과정/)).toBeNull();
});

it('적용을 확인한 수정안과 확인한 범위를 알린다', () => {
  const { container } = show({
    changeStatus: 'applied',
    changes: [
      { path: 'src/a.py', diff: '-old\n+new\n', isSyntaxChecked: true },
      { path: 'docs/a.md', diff: '-a\n+b\n', isSyntaxChecked: false },
    ],
  });

  expect(screen.getByText(/테스트는 실행하지 않았습니다/)).toBeTruthy();
  expect(container.querySelector('pre').textContent).toBe('-old\n+new\n');
  expect(screen.getAllByText('문법 확인함')).toHaveLength(1);
});

it('수정안이 없으면 이유를 알린다', () => {
  show({ changeStatus: 'not_allowed' });
  expect(screen.getByText(/AI로 만든 코드를 받지 않는/)).toBeTruthy();
  cleanup();

  show({ changeStatus: 'none' });
  expect(screen.getByText(/수정안이 없습니다/)).toBeTruthy();
  cleanup();

  show({ changeStatus: 'failed' });
  expect(screen.getByText(/실제 코드에 적용되지 않아/)).toBeTruthy();
});
