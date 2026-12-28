import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import ExamplePage from '../src/pages/example-page';
import exampleService from '../src/services/example-service';

afterEach(cleanup);

it('분석 결과를 먼저 보여 주고 댓글 자리는 만들지 않는다', async () => {
  const getDetails = vi.spyOn(exampleService, 'getDetails').mockResolvedValue({
    title: '너비를 바꿀 수 없음',
    body: '이슈 본문입니다.',
    state: 'open',
    labels: [],
    repoFullName: 'pallets/click',
    githubIssueNumber: 3933,
    htmlUrl: 'https://github.com/pallets/click/issues/3933',
    analysis: {
      summary: '요약입니다.',
      solution: '해결 방법입니다.',
      relatedFiles: [],
      codeSnippets: [],
      steps: [],
      commitSha: 'a'.repeat(40),
    },
  });
  render(
    <MemoryRouter initialEntries={['/examples/7']}>
      <Routes>
        <Route path="/examples/:issueId" element={<ExamplePage />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('해결 방법입니다.')).toBeTruthy();
  expect(getDetails).toHaveBeenCalledWith('7');

  fireEvent.click(screen.getByRole('tab', { name: '이슈 내용' }));
  expect(await screen.findByText('이슈 본문입니다.')).toBeTruthy();
  expect(screen.queryByText(/댓글/)).toBeNull();
});
