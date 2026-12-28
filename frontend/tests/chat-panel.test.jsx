import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import ChatPanel from '../src/components/issue/chat-panel';
import chatService from '../src/services/chat-service';

vi.mock('../src/components/usage/usage-text', () => ({ default: () => null }));

// jsdom에는 dialog를 닫는 기능이 없다.
HTMLDialogElement.prototype.close = () => {};

let onEvent, finish, fail;

const open = async () => {
  vi.spyOn(chatService, 'getMessages').mockResolvedValue([]);
  vi.spyOn(chatService, 'ask').mockImplementation(
    (issueId, question, handler) =>
      new Promise((resolve, reject) => {
        [onEvent, finish, fail] = [handler, resolve, reject];
      }),
  );
  render(<ChatPanel issueId={1} isAnalyzed />);
  const input = await screen.findByLabelText('질문');
  fireEvent.change(input, { target: { value: '인증은 어디에 있나요?' } });
  fireEvent.click(screen.getByRole('button', { name: '전송' }));
};

afterEach(cleanup);

const send = (event) => act(() => onEvent(event));

it('찾는 과정과 답변을 받는 대로 보여 준다', async () => {
  await open();
  expect(screen.getByText('질문을 읽고 있습니다...')).toBeTruthy();

  await send({ type: 'text', text: '찾아보겠습니다.' });
  await send({ type: 'step', step: { type: 'read', target: 'src/auth.py' } });
  expect(screen.queryByText('찾아보겠습니다.')).toBeNull();
  expect(screen.getByText('읽기: src/auth.py')).toBeTruthy();

  await send({ type: 'text', text: '인증은 ' });
  await send({ type: 'text', text: '여기 있습니다.' });
  expect(await screen.findByText('인증은 여기 있습니다.')).toBeTruthy();

  const sources = [
    { path: 'src/auth.py', startLine: 1, endLine: 9, githubUrl: 'https://a' },
    {
      path: 'README.md',
      startLine: null,
      endLine: null,
      githubUrl: 'https://b',
    },
  ];
  chatService.getMessages.mockResolvedValue([
    { messageId: 1, role: 'user', content: '인증은 어디에 있나요?' },
    {
      messageId: 2,
      role: 'assistant',
      content: '인증은 여기 있습니다.',
      sources,
    },
  ]);
  await act(() => finish());
  expect(screen.getByRole('link', { name: 'src/auth.py:1-9' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'README.md' })).toBeTruthy();
});

it('실패하면 쓰던 답변을 지우고 질문을 되돌린다', async () => {
  await open();
  await send({ type: 'text', text: '인증은' });
  await act(() => fail(new Error('다시 시도해주세요.')));

  expect(screen.getByRole('alert').textContent).toBe('다시 시도해주세요.');
  expect(screen.queryByText('인증은')).toBeNull();
  expect(screen.getByLabelText('질문').value).toBe('인증은 어디에 있나요?');
});

it('분석하지 않은 이슈는 대화를 불러오지 않고 이유를 알린다', () => {
  const getMessages = vi.spyOn(chatService, 'getMessages');
  render(<ChatPanel issueId={1} isAnalyzed={false} />);

  expect(screen.getByText('아직 질문할 수 없습니다')).toBeTruthy();
  expect(getMessages).not.toHaveBeenCalled();
});
