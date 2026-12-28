import githubClient from '../clients/githubClient.js';
import analysisModel from '../models/analysisModel.js';
import issueModel from '../models/issueModel.js';
import repositoryModel from '../models/repositoryModel.js';
import { notFound } from '../utils/errors.js';
import analysisService from './analysisService.js';
import { judgeContribution } from './contribution.js';
import policyService from './policyService.js';
import userService from './userService.js';

// 이슈를 GitHub에서 읽어 저장하고, 기여해도 되는지와 저장된 분석을 함께 돌려준다.
async function open({ userId, owner, name, issueNumber, githubAccessToken }) {
  const [user, found] = await Promise.all([
    userService.getUser(userId),
    githubClient.getIssue(owner, name, issueNumber, githubAccessToken),
  ]);
  const { repository, issue, comments, pullRequests } = found;
  const [issueId, policy] = await Promise.all([
    save(repository, issue),
    policyService.getPolicy(user, repository.fullName, githubAccessToken),
  ]);
  await issueModel.saveRecent(userId, issueId);

  const analysis = await analysisModel.findByIssueId(issueId);
  return {
    ...(await issueModel.findById(issueId, userId)),
    comments,
    contribution: judgeContribution({ repository, issue, pullRequests, policy }),
    analysis: analysis && {
      ...analysis,
      staleReasons: await analysisService.findStaleReasons(
        analysis,
        found,
        githubAccessToken
      ),
    },
    isAnalyzing: analysisService.isRunning(issueId),
    // 분석할 수 없는 이유. 분석할 수 있으면 null
    analysisBlock: analysisService.findBlock(user, repository, issue)?.message ?? null,
  };
}

// 저장한 이슈의 번호를 돌려준다.
async function save(repository, issue) {
  return issueModel.save(await repositoryModel.save(repository), issue);
}

const getRecent = (userId, filter) => issueModel.findRecent(userId, filter);

async function getSaved(issueId) {
  const issue = await issueModel.findById(issueId);
  if (!issue) throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
  return issue;
}

async function updatePin(userId, issueId, isPinned) {
  await getSaved(issueId);
  await issueModel.updatePin(userId, issueId, isPinned);
}

export default { open, getRecent, updatePin };
