import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import UsageGuide from '../src/components/usage/usage-guide';
import accountService from '../src/services/account-service';

const usage = (limits) =>
  ['repository_analysis', 'issue_analysis', 'chat_message'].map(
    (kind, index) => ({ kind, used: index, limit: limits[index] }),
  );

afterEach(cleanup);

it('남은 횟수와 저장소 크기 제한을 알린다', async () => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue({
    isOwner: false,
    usage: usage([1, 3, 5]),
    sizeLimits: { repositoryMb: 100, sourceMb: 1 },
  });
  render(<UsageGuide />);

  expect(await screen.findByText('0/1회 사용')).toBeTruthy();
  expect(screen.getByText('1/3회 사용')).toBeTruthy();
  expect(screen.getByText(/100MB를 넘거나/)).toBeTruthy();
});

it('운영자에게는 제한이 없다고 알린다', async () => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue({
    isOwner: true,
    usage: usage([null, null, null]),
    sizeLimits: null,
  });
  render(<UsageGuide />);

  expect(await screen.findByText(/운영자 계정은/)).toBeTruthy();
  expect(screen.queryByText(/MB를 넘/)).toBeNull();
});
