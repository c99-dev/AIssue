import { request, requestStream } from './api';

const pathOf = (repoId) => `/repositories/${repoId}/chat`;

const getMessages = (repoId) => request(pathOf(repoId));

// 답변을 쓰는 동안 text와 step 이벤트를 onEvent로 넘긴다.
const ask = (repoId, question, onEvent) =>
  requestStream(
    pathOf(repoId),
    { method: 'POST', body: { question } },
    onEvent,
  );

const reset = (repoId) => request(pathOf(repoId), { method: 'DELETE' });

export default { getMessages, ask, reset };
