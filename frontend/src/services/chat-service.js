import { request, requestStream } from './api';

const pathOf = (issueId) => `/issues/${issueId}/chat`;

const getMessages = (issueId) => request(pathOf(issueId));

// 답변을 쓰는 동안 text와 step 이벤트를 onEvent로 넘긴다.
const ask = (issueId, question, onEvent) =>
  requestStream(
    pathOf(issueId),
    { method: 'POST', body: { question } },
    onEvent,
  );

const reset = (issueId) => request(pathOf(issueId), { method: 'DELETE' });

export default { getMessages, ask, reset };
