import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import IssueAnalysis from '../src/components/issue/issue-analysis';
import accountService from '../src/services/account-service';
import issueService from '../src/services/issue-service';

const analysis = {
  summary: '너비를 바꿀 수 없다.',
  solution: '인자를 추가한다.',
  relatedFiles: [
    { path: 'src/a.py', reason: '너비를 계산한다.', githubUrl: 'https://a' },
  ],
  codeSnippets: [],
  steps: [
    { type: 'search', target: 'column width' },
    { type: 'read', target: 'src/a.py:1-20' },
  ],
  commitSha: 'a'.repeat(40),
  analyzedAt: '2026-12-29T00:00:00Z',
};
const issue = { repoId: 1, githubIssueNumber: 7 };

afterEach(cleanup);

it('관련 파일의 이유와 AI가 살펴본 과정을 보여 준다', () => {
  render(<IssueAnalysis issue={{ ...issue, analysis }} />);

  expect(screen.getByText('너비를 계산한다.')).toBeTruthy();
  expect(screen.getByText('관련 코드를 찾지 못했습니다.')).toBeTruthy();
  expect(screen.getByText('AI가 살펴본 과정 (2단계)')).toBeTruthy();
  expect(screen.getByText('읽기: src/a.py:1-20')).toBeTruthy();
});

it('과정을 남기지 않은 예전 분석도 보여 준다', () => {
  render(
    <IssueAnalysis
      issue={{ ...issue, analysis: { ...analysis, steps: [] } }}
    />,
  );

  expect(screen.queryByText(/살펴본 과정/)).toBeNull();
});

it('버튼을 눌렀을 때만 분석하고 실패하면 이유를 알린다', async () => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue(null);
  const analyze = vi
    .spyOn(issueService, 'analyze')
    .mockRejectedValueOnce(new Error('한도를 모두 썼습니다.'))
    .mockResolvedValueOnce(analysis);
  const onAnalyzed = vi.fn();
  render(<IssueAnalysis issue={issue} onAnalyzed={onAnalyzed} />);
  expect(analyze).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button'));
  expect(await screen.findByText('한도를 모두 썼습니다.')).toBeTruthy();

  fireEvent.click(screen.getByRole('button'));
  await vi.waitFor(() => expect(onAnalyzed).toHaveBeenCalledWith(analysis));
  expect(analyze).toHaveBeenCalledWith(1, 7);
});
