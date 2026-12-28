import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import AiUsagePage from '../src/pages/ai-usage-page';
import adminService from '../src/services/admin-service';

const totals = {
  tasks: 2,
  calls: 7,
  failedCalls: 1,
  inputTokens: 1000,
  cachedTokens: 400,
  outputTokens: 200,
  costUsd: 0.01,
};

afterEach(cleanup);

it('비용과 기능별 사용량을 보여 주고 기간을 바꾸면 다시 불러온다', async () => {
  const getAiUsage = vi.spyOn(adminService, 'getAiUsage').mockResolvedValue({
    total: { ...totals, unpricedCalls: 0 },
    byDay: [{ ...totals, date: new Date().toISOString().slice(0, 10) }],
    byFeature: [{ ...totals, feature: 'issue_analysis' }],
    recentTasks: [
      {
        ...totals,
        taskId: 'a',
        feature: 'translation',
        repository: null,
        startedAt: '2026-12-29T00:00:00+00:00',
        durationMs: 9000,
      },
    ],
  });
  render(<AiUsagePage />);

  expect(await screen.findByText('$0.0100')).toBeTruthy();
  expect(screen.getByText('40%는 캐시 요금')).toBeTruthy();
  // 두 작업에 14.5원이 들었으므로 작업당 7.3원이다.
  expect(screen.getByRole('row', { name: /이슈 분석.*₩7\.3/ })).toBeTruthy();
  expect(screen.getByRole('row', { name: /설명 번역.*9\.0초/ })).toBeTruthy();

  fireEvent.click(screen.getByRole('tab', { name: '7일' }));
  expect(getAiUsage).toHaveBeenLastCalledWith(7);
  await screen.findByText('$0.0100');
});

it('기록이 없으면 빈 화면으로 알린다', async () => {
  vi.spyOn(adminService, 'getAiUsage').mockResolvedValue({
    total: { ...totals, calls: 0 },
    byDay: [],
    byFeature: [],
    recentTasks: [],
  });
  render(<AiUsagePage />);

  expect(await screen.findByText(/AI를 부르지 않았습니다/)).toBeTruthy();
});
