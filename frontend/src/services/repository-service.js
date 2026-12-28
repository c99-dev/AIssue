import { request } from './api';

const analyze = (repoUrl) =>
  request('/repositories/analyze', { method: 'POST', body: { repoUrl } });

const getStatus = (repoId) => request(`/repositories/${repoId}/status`);

// 분석 중이거나 최근에 실패한 저장소
const getInProgress = () => request('/repositories/analyzing');

const getNewlyAnalyzed = () => request('/repositories/newly-analyzed');

const getTracked = () => request('/repositories/tracked');

const getDetails = (repoId) => request(`/repositories/${repoId}`);

const getIssues = (repoId) => request(`/repositories/${repoId}/issues`);

const updateFavorite = (repoId, isFavorite) =>
  request(`/repositories/tracked/${repoId}/favorite`, {
    method: 'PATCH',
    body: { isFavorite },
  });

const remove = (repoId) =>
  request(`/repositories/tracked/${repoId}`, { method: 'DELETE' });

export default {
  analyze,
  getStatus,
  getInProgress,
  getNewlyAnalyzed,
  getTracked,
  getDetails,
  getIssues,
  updateFavorite,
  remove,
};
