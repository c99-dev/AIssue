import aiServerClient from '../clients/aiServerClient.js';
import githubClient from '../clients/githubClient.js';
import config from '../config.js';
import analysisModel from '../models/analysisModel.js';
import issueModel from '../models/issueModel.js';
import { AppError, notFound } from '../utils/errors.js';
import { judgeContribution } from './contribution.js';
import policyService from './policyService.js';
import usageLimitService from './usageLimitService.js';
import userService from './userService.js';

// 진행 중인 분석. 이슈 번호로 찾는다.
const running = new Map();

const isRunning = (issueId) => running.has(issueId);

// 이슈를 분석하며 과정을 onEvent로 알리고 저장한 결과를 돌려준다. 이미 분석한 이슈는
// isRedo일 때만 다시 분석한다. 같은 이슈를 분석하는 중이면 지금까지의 과정부터 함께 본다.
async function analyze({ userId, issueId, isRedo, githubAccessToken, onEvent }) {
  if (!isRunning(issueId)) {
    const saved = await analysisModel.findByIssueId(issueId);
    if (saved && !isRedo) return saved;

    const request = await prepare({ userId, issueId, saved, githubAccessToken });
    // 준비하는 동안 다른 요청이 먼저 시작했을 수 있다.
    if (!isRunning(issueId)) running.set(issueId, start(issueId, request));
  }
  const job = running.get(issueId);
  job.events.forEach(onEvent);
  job.listeners.add(onEvent);
  await job.finished;
  return analysisModel.findByIssueId(issueId);
}

// 분석하기 전에 GitHub에서 지금 상태를 다시 읽고 분석해도 되는지 확인한다.
async function prepare({ userId, issueId, saved, githubAccessToken }) {
  const stored = await issueModel.findById(issueId);
  if (!stored) throw notFound('이슈를 찾을 수 없습니다.', 'ISSUE_NOT_FOUND');
  const [owner, name] = stored.repoFullName.split('/');
  const [user, found] = await Promise.all([
    userService.getUser(userId),
    githubClient.getIssue(owner, name, stored.githubIssueNumber, githubAccessToken),
  ]);
  const block = findBlock(user, found.repository, found.issue);
  if (block) throw block;
  if (saved && !user.isOwner) {
    if (saved.isExample) {
      throw new AppError(403, 'FORBIDDEN', '예시로 공개한 분석은 운영자만 다시 할 수 있습니다.');
    }
    const reasons = await findStaleReasons(saved, found, githubAccessToken);
    if (reasons.length === 0) {
      throw new AppError(409, 'ANALYSIS_UP_TO_DATE', '분석한 뒤로 이슈와 관련 코드가 바뀌지 않았습니다.');
    }
  }
  return { user, ...found, githubAccessToken };
}

function start(issueId, request) {
  const job = { events: [], listeners: new Set() };
  const emit = (event) => {
    job.events.push(event);
    job.listeners.forEach((listener) => listener(event));
  };
  job.finished = run(issueId, request, emit).finally(() => running.delete(issueId));
  return job;
}

async function run(issueId, request, emit) {
  const { user, repository, issue, comments, pullRequests, githubAccessToken } = request;
  const policy = await policyService.getPolicy(user, repository.fullName, githubAccessToken);
  if (policy.level === 'unknown') {
    throw new AppError(
      503,
      'POLICY_UNAVAILABLE',
      '프로젝트의 AI 사용 규칙을 확인하지 못해 분석하지 않았습니다. 잠시 후 다시 시도해주세요.'
    );
  }
  await usageLimitService.consume(user, 'issue_analysis', async () => {
    const { commitSha, ...result } = await aiServerClient.analyzeIssue(
      repository.fullName,
      { issue, comments, allowChanges: policy.level !== 'prohibited' },
      emit
    );
    await analysisModel.save(issueId, {
      result,
      commitSha,
      contribution: judgeContribution({ repository, issue, pullRequests, policy }),
      issueUpdatedAt: issue.updatedAt,
    });
  });
}

// 분석할 수 없으면 이유를 담은 오류를 돌려준다.
function findBlock(user, repository, issue) {
  const block = (errorType, message) => new AppError(400, errorType, message);
  if (repository.isPrivate) {
    return block('REPOSITORY_ACCESS_DENIED', '공개 저장소의 이슈만 분석할 수 있습니다.');
  }
  if (repository.isArchived || repository.isDisabled) {
    return block('REPOSITORY_ARCHIVED', '기여를 받지 않는 저장소라 분석하지 않습니다.');
  }
  if (issue.state !== 'open') {
    return block('ISSUE_CLOSED', '이미 닫힌 이슈는 코드가 고쳐졌을 수 있어 분석하지 않습니다.');
  }
  const { maxRepositoryMb } = config;
  if (!user.isOwner && repository.sizeMb > maxRepositoryMb) {
    return block(
      'REPOSITORY_SIZE_EXCEEDED',
      `${maxRepositoryMb}MB가 넘는 저장소는 분석할 수 없습니다. (현재 ${Math.round(repository.sizeMb)}MB)`
    );
  }
  return null;
}

// 분석한 뒤에 바뀐 것. issue는 이슈나 댓글, code는 분석에 나온 파일이다.
async function findStaleReasons(analysis, { repository, issue }, githubAccessToken) {
  const reasons = [];
  if (issue.updatedAt > analysis.issueUpdatedAt) reasons.push('issue');
  try {
    const changed = new Set(
      await githubClient.getChangedFiles(
        repository.fullName,
        analysis.commitSha,
        githubAccessToken
      )
    );
    const files = [...analysis.files, ...analysis.changes];
    if (files.some((file) => changed.has(file.path))) reasons.push('code');
  } catch (error) {
    // 바뀌었는지 모를 뿐이므로 저장된 분석은 그대로 보여 준다.
    console.warn(`${repository.fullName} 변경 확인 실패:`, error.message);
  }
  return reasons;
}

// 서버를 끄기 전에 진행 중인 분석을 저장한다.
const waitForRunning = () =>
  Promise.allSettled([...running.values()].map((job) => job.finished));

export default { analyze, isRunning, findBlock, findStaleReasons, waitForRunning };
