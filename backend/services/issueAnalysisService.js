import aiServerClient from '../clients/aiServerClient.js';
import issueAnalysisModel from '../models/issueAnalysisModel.js';
import issueService from './issueService.js';
import repositoryService from './repositoryService.js';
import usageLimitService from './usageLimitService.js';

// 같은 이슈를 동시에 요청하면 진행 중인 분석을 함께 기다린다.
const running = new Map();

// 이슈를 분석한다. 이미 분석한 이슈는 저장된 결과를 돌려준다.
async function analyze({ userId, repoId, issueNumber }) {
  const issue = await issueService.getIssue(repoId, issueNumber);
  const saved = await issueAnalysisModel.findByIssueId(issue.issueId);
  if (saved) return saved;

  const repository = await repositoryService.getAnalyzedRepository(repoId);
  if (!running.has(issue.issueId)) {
    const work = usageLimitService
      .consume(userId, 'issue_analysis', async () => {
        const result = await aiServerClient.analyzeIssue(repository.fullName, issue);
        await issueAnalysisModel.save(issue.issueId, result);
      })
      .finally(() => running.delete(issue.issueId));
    running.set(issue.issueId, work);
  }
  await running.get(issue.issueId);
  return issueAnalysisModel.findByIssueId(issue.issueId);
}

export default { analyze };
