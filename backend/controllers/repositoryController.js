import IssueModel from '../models/Issue.js';
import LicenseModel from '../models/License.js';
import Repository from '../models/Repository.js';
import GithubApiService from '../services/githubApiService.js';
import RepositoryAnalysisService from '../services/repositoryAnalysisService.js';
import { notFound } from '../utils/errors.js';
import {
  parseBoolean,
  parseId,
  parseIssueState,
} from '../utils/validators.js';

const NEWLY_ANALYZED_LIMIT = 10;

async function findRepository(req) {
  const repository = await Repository.findById(parseId(req.params.repoId, '저장소 ID'));
  if (!repository) {
    throw notFound('저장소를 찾을 수 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  return repository;
}

// 저장소 분석 시작
async function analyzeRepository(req, res) {
  const { repository, isExistingResult } = await RepositoryAnalysisService.start({
    userId: req.user.userId,
    githubAccessToken: req.githubAccessToken,
    repoUrl: req.body?.repoUrl,
  });
  res.status(isExistingResult ? 200 : 202).json({
    success: true,
    message: isExistingResult
      ? '이미 분석한 결과를 사용합니다.'
      : '저장소 분석을 시작했습니다.',
    data: { ...RepositoryAnalysisService.toStatus(repository), isExistingResult },
  });
}

async function getAnalysisStatus(req, res) {
  const repoId = parseId(req.params.repoId, '저장소 ID');
  res.json({ success: true, data: await RepositoryAnalysisService.getStatus(repoId) });
}

// 내 저장소 목록
async function getTrackedRepositories(req, res) {
  const repositories = await Repository.findTracked(req.user.userId);
  res.json({ success: true, repositories });
}

async function removeTrackedRepository(req, res) {
  const repoId = parseId(req.params.repoId, '저장소 ID');
  if (!(await Repository.untrack(req.user.userId, repoId))) {
    throw notFound('내 저장소 목록에 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  res.json({ success: true, message: '내 저장소에서 삭제했습니다.' });
}

async function getAnalyzingRepositories(req, res) {
  const repositories = await Repository.findInProgress(req.user.userId);
  res.json({
    success: true,
    repositories: repositories.map((item) => RepositoryAnalysisService.toStatus(item)),
  });
}

async function getRecentlyAnalyzedRepositories(req, res) {
  const repositories = await Repository.findNewlyAnalyzed(
    req.user.userId,
    NEWLY_ANALYZED_LIMIT
  );
  res.json({ success: true, repositories });
}

async function getRepositoryDetails(req, res) {
  const repository = await findRepository(req);
  const { userId } = req.user;
  const [tracking, languages, license] = await Promise.all([
    Repository.findTracking(userId, repository.repoId),
    Repository.findLanguages(repository.repoId),
    LicenseModel.findBySpdxId(repository.licenseSpdxId),
    Repository.updateLastViewed(userId, repository.repoId),
  ]);
  res.json({ success: true, data: { ...repository, ...tracking, languages, license } });
}

async function updateFavoriteStatus(req, res) {
  const repoId = parseId(req.params.repoId, '저장소 ID');
  const isFavorite = parseBoolean(req.body?.isFavorite, 'isFavorite');
  if (!(await Repository.updateFavorite(req.user.userId, repoId, isFavorite))) {
    throw notFound('내 저장소 목록에 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  res.json({ success: true, message: '즐겨찾기를 변경했습니다.' });
}

async function getRepositoryIssues(req, res) {
  const repository = await findRepository(req);
  const issues = await IssueModel.findByRepository(
    repository.repoId,
    parseIssueState(req.query.state)
  );
  res.json({ success: true, data: issues });
}

// 이슈 본문, GitHub 댓글, 저장된 AI 분석 결과
async function getRepositoryIssueDetail(req, res) {
  const repository = await findRepository(req);
  const issue = await IssueModel.findByNumber(
    repository.repoId,
    parseId(req.params.issueNumber, '이슈 번호')
  );
  if (!issue) throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');

  const [comments, aiAnalysis] = await Promise.all([
    findComments(repository, issue, req.cookies.githubAccessToken),
    IssueModel.findAnalysis(issue),
  ]);
  const { summary, suggestion, ...data } = issue;
  res.json({ success: true, data: { ...data, comments, aiAnalysis } });
}

// 댓글을 못 불러와도 이슈와 분석 결과는 보여 준다. null이면 조회 실패다.
async function findComments(repository, issue, githubAccessToken) {
  if (!githubAccessToken) return null;
  try {
    return await GithubApiService.getIssueComments(
      repository.fullName,
      issue.githubIssueNumber,
      githubAccessToken
    );
  } catch (error) {
    console.warn('이슈 댓글 조회 실패:', error.message);
    return null;
  }
}

export default {
  analyzeRepository,
  getAnalysisStatus,
  getTrackedRepositories,
  removeTrackedRepository,
  getAnalyzingRepositories,
  getRecentlyAnalyzedRepositories,
  getRepositoryDetails,
  updateFavoriteStatus,
  getRepositoryIssues,
  getRepositoryIssueDetail,
};
