import { request } from './api';

const toQuery = ({ search, limit, offset }) =>
  new URLSearchParams({ limit, offset, ...(search && { search }) });

// 내 저장소 전체의 이슈
const getAll = async (options) =>
  (await request(`/issues?${toQuery(options)}`)).data;

const getRecent = async (options) =>
  (await request(`/issues/recent?${toQuery(options)}`)).data;

const getDetail = async (repoId, issueNumber) =>
  (await request(`/repositories/${repoId}/issues/${issueNumber}`)).data;

const saveRecent = (issueId) =>
  request(`/issues/${issueId}/recent`, { method: 'POST' });

const updatePin = (issueId, isPinned) =>
  request(`/issues/${issueId}/pin`, { method: 'PATCH', body: { isPinned } });

const analyze = async (repoId, issueNumber) =>
  (
    await request(`/issues/${repoId}/${issueNumber}/analyze`, {
      method: 'POST',
    })
  ).data;

export default { getAll, getRecent, getDetail, saveRecent, updatePin, analyze };
