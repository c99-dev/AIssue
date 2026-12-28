import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import UsageGuide from '../src/components/usage/usage-guide';
import accountService from '../src/services/account-service';

const usage = (limits) =>
  ['issue_analysis', 'chat_message'].map((kind, index) => ({
    kind,
    used: index,
    limit: limits[index],
  }));

afterEach(cleanup);

it('남은 횟수와 저장소 크기 제한을 알린다', async () => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue({
    isOwner: false,
    usage: usage([3, 5]),
    maxRepositoryMb: 500,
  });
  render(<UsageGuide />);

  expect(await screen.findByText('0/3회 사용')).toBeTruthy();
  expect(screen.getByText('1/5회 사용')).toBeTruthy();
  expect(screen.getByText(/500MB를 넘는/)).toBeTruthy();
});

it('운영자에게는 제한이 없다고 알린다', async () => {
  vi.spyOn(accountService, 'getAccount').mockResolvedValue({
    isOwner: true,
    usage: usage([null, null]),
    maxRepositoryMb: null,
  });
  render(<UsageGuide />);

  expect(await screen.findByText(/운영자 계정은/)).toBeTruthy();
  expect(screen.queryByText(/MB를 넘/)).toBeNull();
});
