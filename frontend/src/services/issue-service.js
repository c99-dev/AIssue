import { request } from './api';

const toQuery = ({ search, limit, offset }) =>
  new URLSearchParams({ limit, offset, ...(search && { search }) });

const pathOf = (repoId, issueNumber) =>
  `/repositories/${repoId}/issues/${issueNumber}`;

// 내 저장소 전체의 이슈
const getAll = (options) => request(`/issues?${toQuery(options)}`);

const getRecent = (options) => request(`/issues/recent?${toQuery(options)}`);

const getDetails = (repoId, issueNumber) =>
  request(pathOf(repoId, issueNumber));

const saveRecent = (issueId) =>
  request(`/issues/${issueId}/recent`, { method: 'POST' });

const updatePin = (issueId, isPinned) =>
  request(`/issues/${issueId}/pin`, { method: 'PATCH', body: { isPinned } });

const analyze = (repoId, issueNumber) =>
  request(`${pathOf(repoId, issueNumber)}/analysis`, { method: 'POST' });

export default {
  getAll,
  getRecent,
  getDetails,
  saveRecent,
  updatePin,
  analyze,
};
