import githubClient from '../clients/githubClient.js';
import issueAnalysisModel from '../models/issueAnalysisModel.js';
import issueModel from '../models/issueModel.js';
import { notFound } from '../utils/errors.js';

async function getIssue(repoId, issueNumber) {
  const issue = await issueModel.findByNumber(repoId, issueNumber);
  assertFound(issue);
  return issue;
}

function assertFound(found) {
  if (!found) throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
}

const getMyIssues = (userId, filter) => issueModel.findByUser(userId, filter);
const getRecentIssues = (userId, filter) => issueModel.findRecent(userId, filter);
const getRepositoryIssues = (repoId, state) => issueModel.findByRepository(repoId, state);

// 이슈 본문, GitHub 댓글, 저장된 AI 분석 결과
async function getDetails(repoId, issueNumber, githubAccessToken) {
  const issue = await getIssue(repoId, issueNumber);
  const [comments, analysis] = await Promise.all([
    findComments(issue, githubAccessToken),
    issueAnalysisModel.findByIssueId(issue.issueId),
  ]);
  return { ...issue, comments, analysis };
}

// 댓글을 못 불러와도 이슈와 분석 결과는 보여 준다. null이면 조회 실패다.
async function findComments(issue, githubAccessToken) {
  if (!githubAccessToken) return null;
  try {
    return await githubClient.getIssueComments(
      issue.repoFullName,
      issue.githubIssueNumber,
      githubAccessToken
    );
  } catch (error) {
    console.warn('이슈 댓글 조회 실패:', error.message);
    return null;
  }
}

async function saveRecent(userId, issueId) {
  assertFound(await issueModel.saveRecent(userId, issueId));
}

async function updatePin(userId, issueId, isPinned) {
  assertFound(await issueModel.updatePin(userId, issueId, isPinned));
}

export default {
  getIssue,
  getMyIssues,
  getRecentIssues,
  getRepositoryIssues,
  getDetails,
  saveRecent,
  updatePin,
};
