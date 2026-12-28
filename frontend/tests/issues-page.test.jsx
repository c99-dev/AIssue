import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import IssuesPage from '../src/pages/issues-page';
import accountService from '../src/services/account-service';
import issueService from '../src/services/issue-service';
import { issue } from './fixtures';

const Location = () => useLocation().pathname;

beforeEach(() => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue(null);
});
afterEach(cleanup);

const open = () =>
  render(
    <MemoryRouter initialEntries={['/issues']}>
      <Routes>
        <Route path="/issues" element={<IssuesPage />} />
        <Route path="*" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  );

function submit(address) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: address } });
  fireEvent.click(screen.getByRole('button', { name: '이슈 열기' }));
}

it('넣은 주소의 화면으로 옮기고 다른 주소는 이유를 알린다', async () => {
  vi.spyOn(issueService, 'getRecent').mockResolvedValue({
    items: [],
    nextCursor: null,
  });
  open();
  expect(await screen.findByText('아직 열어 본 이슈가 없습니다')).toBeTruthy();

  submit('https://github.com/pallets/click/pull/1');
  expect(screen.getByRole('alert').textContent).toMatch(/주소가 아닙니다/);
  submit('https://github.com/pallets/click/issues/7');
  expect(screen.getByText('/repositories/pallets/click/issues/7')).toBeTruthy();
});

it('열어 본 이슈를 이어서 불러오고 고정한다', async () => {
  const second = { ...issue, issueId: 2, title: '둘째 이슈' };
  const getRecent = vi
    .spyOn(issueService, 'getRecent')
    .mockResolvedValueOnce({ items: [issue], nextCursor: 20 })
    .mockResolvedValueOnce({ items: [second], nextCursor: null })
    .mockResolvedValueOnce({
      items: [{ ...second, isPinned: true }, issue],
      nextCursor: null,
    });
  const updatePin = vi.spyOn(issueService, 'updatePin').mockResolvedValue(null);
  open();

  fireEvent.click(await screen.findByRole('button', { name: '더 불러오기' }));
  await screen.findByText('둘째 이슈');
  expect(getRecent.mock.calls).toEqual([[null], [20]]);
  expect(screen.queryByRole('button', { name: '더 불러오기' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: '둘째 이슈 고정' }));
  await vi.waitFor(() =>
    expect(
      screen
        .getByRole('button', { name: '둘째 이슈 고정' })
        .getAttribute('aria-pressed'),
    ).toBe('true'),
  );
  expect(updatePin).toHaveBeenCalledWith(2, true);
});
