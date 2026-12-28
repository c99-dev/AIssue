import { request } from './api';

const getMessages = async (repoId) =>
  (await request(`/chatbot/messages?repoId=${repoId}`)).messages;

const ask = (repoId, content) =>
  request('/chatbot/messages', { method: 'POST', body: { repoId, content } });

const reset = (repoId) =>
  request(`/chatbot/messages?repoId=${repoId}`, { method: 'DELETE' });

export default { getMessages, ask, reset };
