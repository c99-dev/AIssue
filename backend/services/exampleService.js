import analysisModel from '../models/analysisModel.js';
import issueModel from '../models/issueModel.js';
import { notFound } from '../utils/errors.js';

const getExamples = () => issueModel.findExamples();

// 운영자가 공개한 이슈만 돌려준다. GitHub은 로그인한 사용자의 토큰으로 읽으므로
// 댓글은 빼고 기여 조건은 분석할 때 저장한 것을 보여 준다.
async function getExample(issueId) {
  const analysis = await analysisModel.findByIssueId(issueId);
  if (!analysis?.isExample) {
    throw notFound('예시를 찾을 수 없습니다.', 'EXAMPLE_NOT_FOUND');
  }
  return { ...(await issueModel.findById(issueId)), analysis };
}

async function updateExample(issueId, isExample) {
  if (!(await analysisModel.updateExample(issueId, isExample))) {
    throw notFound('분석한 이슈가 아닙니다.', 'ANALYSIS_NOT_FOUND');
  }
}

export default { getExamples, getExample, updateExample };
