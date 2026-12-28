import issueAnalysisService from '../services/issueAnalysisService.js';
import issueService from '../services/issueService.js';
import {
  parseBoolean,
  parseId,
  parseIssueState,
  parsePaging,
  parseSearch,
} from '../utils/validators.js';

const parseIssueId = (req) => parseId(req.params.issueId, '이슈 ID');

const parseIssuePath = (req) => ({
  repoId: parseId(req.params.repoId, '저장소 ID'),
  issueNumber: parseId(req.params.issueNumber, '이슈 번호'),
});

// 내 저장소들의 이슈 목록
async function getMyIssues(req, res) {
  const issues = await issueService.getMyIssues(req.user.userId, {
    ...parsePaging(req.query),
    state: parseIssueState(req.query.state),
    search: parseSearch(req.query.search),
  });
  res.json({ data: issues });
}

async function getRecentIssues(req, res) {
  const issues = await issueService.getRecentIssues(req.user.userId, {
    ...parsePaging(req.query),
    search: parseSearch(req.query.search),
  });
  res.json({ data: issues });
}

async function saveRecentIssue(req, res) {
  await issueService.saveRecent(req.user.userId, parseIssueId(req));
  res.sendStatus(204);
}

async function updatePin(req, res) {
  const isPinned = parseBoolean(req.body?.isPinned, 'isPinned');
  await issueService.updatePin(req.user.userId, parseIssueId(req), isPinned);
  res.sendStatus(204);
}

async function getRepositoryIssues(req, res) {
  const issues = await issueService.getRepositoryIssues(
    parseId(req.params.repoId, '저장소 ID'),
    parseIssueState(req.query.state)
  );
  res.json({ data: issues });
}

async function getIssueDetails(req, res) {
  const { repoId, issueNumber } = parseIssuePath(req);
  const { githubAccessToken } = req.cookies;
  res.json({
    data: await issueService.getDetails(repoId, issueNumber, githubAccessToken),
  });
}

async function analyzeIssue(req, res) {
  const analysis = await issueAnalysisService.analyze({
    userId: req.user.userId,
    ...parseIssuePath(req),
  });
  res.json({ data: analysis });
}

export default {
  getMyIssues,
  getRecentIssues,
  saveRecentIssue,
  updatePin,
  getRepositoryIssues,
  getIssueDetails,
  analyzeIssue,
};
