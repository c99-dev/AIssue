import { request } from './api';

const analyze = async (repoUrl) =>
  (
    await request('/repositories/analyze', {
      method: 'POST',
      body: { repoUrl },
    })
  ).data;

const getStatus = async (repoId) =>
  (await request(`/repositories/${repoId}/status`)).data;

// 분석 중이거나 최근에 실패한 저장소
const getInProgress = async () =>
  (await request('/repositories/analyzing')).repositories;

const getNewlyAnalyzed = async () =>
  (await request('/repositories/recently-analyzed')).repositories;

const getTracked = async () =>
  (await request('/repositories/tracked')).repositories;

const getDetails = async (repoId) =>
  (await request(`/repositories/${repoId}/details`)).data;

const getIssues = async (repoId) =>
  (await request(`/repositories/${repoId}/issues`)).data;

const updateFavorite = (repoId, isFavorite) =>
  request(`/repositories/${repoId}/favorite`, {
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
