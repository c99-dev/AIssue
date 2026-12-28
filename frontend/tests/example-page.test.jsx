import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import ExamplePage from '../src/pages/example-page';
import exampleService from '../src/services/example-service';
import { analysis, contribution, issue } from './fixtures';

afterEach(cleanup);

it('저장한 분석과 기여 조건을 보여 주고 댓글 자리는 만들지 않는다', async () => {
  const getDetails = vi.spyOn(exampleService, 'getDetails').mockResolvedValue({
    ...issue,
    comments: undefined,
    analysis: { ...analysis, contribution },
  });
  render(
    <MemoryRouter initialEntries={['/examples/7']}>
      <Routes>
        <Route path="/examples/:issueId" element={<ExamplePage />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByText('인자를 추가합니다.')).toBeTruthy();
  expect(getDetails).toHaveBeenCalledWith('7');
  expect(screen.getByText(/분석한 날.*지금은 다를 수 있습니다/)).toBeTruthy();
  expect(screen.queryByRole('tab', { name: '질문' })).toBeNull();

  fireEvent.click(screen.getByRole('tab', { name: '이슈 내용' }));
  expect(await screen.findByText('이슈 본문입니다.')).toBeTruthy();
  expect(screen.queryByText(/댓글/)).toBeNull();
});
