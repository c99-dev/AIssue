import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthContext } from '../src/contexts/auth-context';
import IssuePage from '../src/pages/issue-page';
import accountService from '../src/services/account-service';
import issueService from '../src/services/issue-service';
import { analysis, contribution, issue } from './fixtures';

// jsdom에는 dialog를 닫는 기능이 없다.
HTMLDialogElement.prototype.close = () => {};

beforeEach(() => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue(null);
});
afterEach(cleanup);

async function openIssue(changes = {}, user = { isOwner: false }) {
  const open = vi
    .spyOn(issueService, 'open')
    .mockResolvedValue({ ...issue, ...changes });
  render(
    <AuthContext value={{ user }}>
      <MemoryRouter initialEntries={['/repositories/pallets/click/issues/7']}>
        <Routes>
          <Route
            path="/repositories/:owner/:name/issues/:issueNumber"
            element={<IssuePage />}
          />
        </Routes>
      </MemoryRouter>
    </AuthContext>,
  );
  await screen.findByRole('heading', { name: issue.title });
  expect(open).toHaveBeenCalledWith('pallets', 'click', '7');
}

it('기여 조건을 근거와 함께 먼저 알린다', async () => {
  await openIssue();

  expect(screen.getByText('기여하기 전에 확인할 것이 있습니다')).toBeTruthy();
  expect(screen.getByText('“No AI.”')).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'CONTRIBUTING.md' }).getAttribute('href'),
  ).toBe('https://c');
});

it('버튼을 눌렀을 때만 분석하고 과정과 결과를 이어서 보여 준다', async () => {
  let onEvent, finish;
  const analyze = vi.spyOn(issueService, 'analyze').mockImplementation(
    (issueId, options, handler) =>
      new Promise((resolve) => {
        [onEvent, finish] = [handler, resolve];
      }),
  );
  await openIssue();
  expect(analyze).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'AI 분석 시작' }));
  expect(analyze.mock.calls[0].slice(0, 2)).toEqual([1, { isRedo: false }]);
  await act(() => onEvent({ type: 'progress', stage: 'download' }));
  // 다른 탭을 보고 와도 과정이 이어진다.
  fireEvent.click(screen.getByRole('tab', { name: '이슈 내용' }));
  await act(() =>
    onEvent({ type: 'step', step: { type: 'search', target: 'width' } }),
  );
  fireEvent.click(screen.getByRole('tab', { name: 'AI 분석' }));
  expect(screen.getByText('코드 내려받기')).toBeTruthy();
  expect(screen.getByText('검색: width')).toBeTruthy();

  await act(() =>
    finish({ ...analysis, contribution: { ...contribution, level: 'ok' } }),
  );
  expect(screen.getByText('인자를 추가합니다.')).toBeTruthy();
  expect(screen.getByText('기여를 막는 것이 없습니다')).toBeTruthy();
  // 바뀐 것이 없으면 다시 분석할 수 없다.
  expect(screen.queryByRole('button', { name: '다시 분석' })).toBeNull();
});

it('분석에 실패하면 이유를 알리고 다시 시작할 수 있다', async () => {
  vi.spyOn(issueService, 'analyze').mockRejectedValue(
    new Error('한도를 모두 썼습니다.'),
  );
  await openIssue();
  fireEvent.click(screen.getByRole('button', { name: 'AI 분석 시작' }));

  expect(await screen.findByText('한도를 모두 썼습니다.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'AI 분석 시작' })).toBeTruthy();
});

it('분석할 수 없는 이슈에는 시작 버튼 대신 이유를 보여 준다', async () => {
  await openIssue({ analysisBlock: '이미 닫힌 이슈입니다.' });

  expect(screen.getByText('이미 닫힌 이슈입니다.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'AI 분석 시작' })).toBeNull();
});

it('분석한 뒤로 바뀐 것이 있으면 알리고 다시 분석하게 한다', async () => {
  const analyze = vi
    .spyOn(issueService, 'analyze')
    .mockResolvedValue({ ...analysis, summary: '새 요약입니다.' });
  await openIssue({ analysis: { ...analysis, staleReasons: ['code'] } });

  expect(screen.getByText(/분석에 나온 파일이 그 뒤로/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: '다시 분석' }));
  expect(await screen.findByText('새 요약입니다.')).toBeTruthy();
  expect(analyze.mock.calls[0][1]).toEqual({ isRedo: true });
});

it('예시로 공개한 분석은 운영자만 다시 분석한다', async () => {
  const example = { ...analysis, isExample: true, staleReasons: ['issue'] };
  await openIssue({ analysis: example });
  expect(screen.getByText(/이슈나 댓글이 바뀌었습니다/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: '다시 분석' })).toBeNull();
  cleanup();

  await openIssue({ analysis: example }, { isOwner: true });
  expect(screen.getByRole('button', { name: '다시 분석' })).toBeTruthy();
  expect(screen.getByRole('switch', { name: '예시로 공개' })).toBeTruthy();
});
