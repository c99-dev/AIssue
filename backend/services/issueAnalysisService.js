import IssueModel from '../models/Issue.js';
import Repository from '../models/Repository.js';
import { AppError, notFound } from '../utils/errors.js';
import FlaskService from './flaskService.js';
import UsageService from './usageService.js';

// 같은 이슈를 동시에 요청하면 진행 중인 분석을 함께 기다린다.
const running = new Map();

export function assertReady(repository) {
  if (!repository) {
    throw notFound('저장소를 찾을 수 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  if (!repository.lastAnalyzedAt) {
    throw new AppError(
      409,
      'ANALYSIS_REQUIRED',
      '저장소 분석이 끝난 뒤에 이용할 수 있습니다.'
    );
  }
}

// 이슈를 분석한다. 이미 분석한 이슈는 저장된 결과를 돌려준다.
async function analyze({ userId, repoId, issueNumber }) {
  const issue = await IssueModel.findByNumber(repoId, issueNumber);
  if (!issue) throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
  if (issue.analyzedAt) return IssueModel.findAnalysis(issue);

  const repository = await Repository.findById(repoId);
  assertReady(repository);

  if (!running.has(issue.issueId)) {
    const work = UsageService.consume(userId, 'issue_analysis', async () => {
      const result = await FlaskService.analyzeIssue({
        repoUrl: repository.htmlUrl,
        title: issue.title,
        body: issue.body,
      });
      await IssueModel.saveAnalysis(issue.issueId, result);
    }).finally(() => running.delete(issue.issueId));
    running.set(issue.issueId, work);
  }
  await running.get(issue.issueId);
  return IssueModel.findAnalysis(await IssueModel.findByNumber(repoId, issueNumber));
}

export default { analyze };
