import IssueModel from '../models/Issue.js';
import IssueAnalysisService from '../services/issueAnalysisService.js';
import { notFound } from '../utils/errors.js';
import {
  parseBoolean,
  parseId,
  parseIssueState,
  parsePaging,
  parseSearch,
} from '../utils/validators.js';

// 내 저장소들의 이슈 목록
async function getMyIssues(req, res) {
  const issues = await IssueModel.findByUser(req.user.userId, {
    ...parsePaging(req.query),
    state: parseIssueState(req.query.state),
    search: parseSearch(req.query.search),
  });
  res.json({ success: true, data: issues });
}

async function getRecentIssues(req, res) {
  const issues = await IssueModel.findRecent(req.user.userId, {
    ...parsePaging(req.query),
    search: parseSearch(req.query.search),
  });
  res.json({ success: true, data: issues });
}

async function saveRecentIssue(req, res) {
  const issueId = parseId(req.params.issueId, '이슈 ID');
  if (!(await IssueModel.saveRecent(req.user.userId, issueId))) {
    throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
  }
  res.json({ success: true });
}

async function updatePin(req, res) {
  const issueId = parseId(req.params.issueId, '이슈 ID');
  const isPinned = parseBoolean(req.body?.isPinned, 'isPinned');
  if (!(await IssueModel.updatePin(req.user.userId, issueId, isPinned))) {
    throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
  }
  res.json({ success: true, isPinned });
}

async function analyzeIssue(req, res) {
  const aiAnalysis = await IssueAnalysisService.analyze({
    userId: req.user.userId,
    repoId: parseId(req.params.repoId, '저장소 ID'),
    issueNumber: parseId(req.params.issueNumber, '이슈 번호'),
  });
  res.json({ success: true, data: aiAnalysis });
}

export default {
  getMyIssues,
  getRecentIssues,
  saveRecentIssue,
  updatePin,
  analyzeIssue,
};
