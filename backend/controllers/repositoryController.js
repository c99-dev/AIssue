import repositoryAnalysisService from '../services/repositoryAnalysisService.js';
import repositoryService from '../services/repositoryService.js';
import { parseBoolean, parseId, parseRepositoryUrl } from '../utils/validators.js';

const parseRepoId = (req) => parseId(req.params.repoId, '저장소 ID');

// 저장소 분석 시작. 이미 분석한 저장소면 저장된 결과를 200으로 알린다.
async function analyzeRepository(req, res) {
  const status = await repositoryAnalysisService.start({
    userId: req.user.userId,
    githubAccessToken: req.githubAccessToken,
    ...parseRepositoryUrl(req.body?.repoUrl),
  });
  res.status(status.isExistingResult ? 200 : 202).json({ data: status });
}

async function getAnalysisStatus(req, res) {
  res.json({ data: await repositoryAnalysisService.getStatus(parseRepoId(req)) });
}

async function getAnalyzingRepositories(req, res) {
  res.json({ data: await repositoryAnalysisService.getInProgress(req.user.userId) });
}

async function getNewlyAnalyzedRepositories(req, res) {
  res.json({ data: await repositoryService.getNewlyAnalyzed(req.user.userId) });
}

// 내 저장소 목록
async function getTrackedRepositories(req, res) {
  res.json({ data: await repositoryService.getTracked(req.user.userId) });
}

async function removeTrackedRepository(req, res) {
  await repositoryService.removeTracked(req.user.userId, parseRepoId(req));
  res.sendStatus(204);
}

async function updateFavorite(req, res) {
  const isFavorite = parseBoolean(req.body?.isFavorite, 'isFavorite');
  await repositoryService.updateFavorite(req.user.userId, parseRepoId(req), isFavorite);
  res.sendStatus(204);
}

async function getRepositoryDetails(req, res) {
  res.json({ data: await repositoryService.getDetails(req.user.userId, parseRepoId(req)) });
}

export default {
  analyzeRepository,
  getAnalysisStatus,
  getAnalyzingRepositories,
  getNewlyAnalyzedRepositories,
  getTrackedRepositories,
  removeTrackedRepository,
  updateFavorite,
  getRepositoryDetails,
};
