import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import AnalysisCard from '../src/components/repository/analysis-card';
import repositoryService from '../src/services/repository-service';

const analyzing = {
  repoId: 1,
  name: 'flask',
  fullName: 'pallets/flask',
  status: 'analyzing',
  progress: 10,
};

const renderCard = () => {
  const onFinished = vi.fn();
  const onRetry = vi.fn();
  render(
    <AnalysisCard
      repository={analyzing}
      onFinished={onFinished}
      onRetry={onRetry}
    />,
  );
  return { onFinished, onRetry };
};

const advance = (ms) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('끝날 때까지 상태를 확인하고 끝나면 한 번 알린다', async () => {
  const getStatus = vi
    .spyOn(repositoryService, 'getStatus')
    .mockResolvedValueOnce({ ...analyzing, progress: 60 })
    .mockResolvedValue({ ...analyzing, status: 'completed', progress: 100 });
  const { onFinished } = renderCard();

  await advance(0);
  expect(screen.getByText('60%')).toBeTruthy();
  await advance(10_000);
  expect(onFinished).toHaveBeenCalledOnce();
  expect(getStatus).toHaveBeenCalledTimes(2);
});

it('실패하면 이유를 보여 주고 다시 분석할 수 있다', async () => {
  vi.spyOn(repositoryService, 'getStatus').mockResolvedValue({
    ...analyzing,
    status: 'failed',
    errorMessage: '저장소를 내려받지 못했습니다.',
  });
  const { onRetry } = renderCard();

  await advance(0);
  expect(screen.getByText('저장소를 내려받지 못했습니다.')).toBeTruthy();
  fireEvent.click(screen.getByText('다시 분석'));
  expect(onRetry).toHaveBeenCalledWith('https://github.com/pallets/flask');
});

it('너무 큰 저장소는 다시 분석할 수 없다', async () => {
  vi.spyOn(repositoryService, 'getStatus').mockResolvedValue({
    ...analyzing,
    status: 'failed',
    errorType: 'REPOSITORY_SIZE_EXCEEDED',
    errorMessage: '저장소가 너무 큽니다.',
  });
  renderCard();

  await advance(0);
  expect(screen.getByText('저장소가 너무 큽니다.')).toBeTruthy();
  expect(screen.queryByText('다시 분석')).toBeNull();
});

it('상태 조회가 한 번 실패해도 계속 확인한다', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(repositoryService, 'getStatus')
    .mockRejectedValueOnce(new Error('연결 실패'))
    .mockResolvedValue({ ...analyzing, progress: 80 });
  renderCard();

  await advance(0);
  expect(screen.getByText('10%')).toBeTruthy();
  await advance(3000);
  expect(screen.getByText('80%')).toBeTruthy();
});
