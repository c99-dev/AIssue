import issueAnalysisModel from '../models/issueAnalysisModel.js';
import issueModel from '../models/issueModel.js';
import { notFound } from '../utils/errors.js';

const getExamples = () => issueModel.findExamples();

// 운영자가 공개한 이슈만 돌려준다. GitHub 댓글은 로그인한 사용자의 토큰으로 읽으므로 뺀다.
async function getExample(issueId) {
  const issue = await issueModel.findExample(issueId);
  if (!issue) throw notFound('예시를 찾을 수 없습니다.', 'EXAMPLE_NOT_FOUND');
  return { ...issue, analysis: await issueAnalysisModel.findByIssueId(issueId) };
}

async function updateExample(issueId, isExample) {
  if (!(await issueAnalysisModel.updateExample(issueId, isExample))) {
    throw notFound('분석한 이슈가 아닙니다.', 'ANALYSIS_NOT_FOUND');
  }
}

export default { getExamples, getExample, updateExample };
