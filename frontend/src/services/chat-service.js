import { request } from './api';

const pathOf = (repoId) => `/repositories/${repoId}/chat`;

const getMessages = (repoId) => request(pathOf(repoId));

const ask = (repoId, question) =>
  request(pathOf(repoId), { method: 'POST', body: { question } });

const reset = (repoId) => request(pathOf(repoId), { method: 'DELETE' });

export default { getMessages, ask, reset };
