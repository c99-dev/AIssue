import IssueModel from '../models/Issue.js';
import Repository from '../models/Repository.js';
import { badRequest, notFound } from '../utils/errors.js';
import { parseRepositoryUrl } from '../utils/validators.js';
import FlaskService from './flaskService.js';
import GithubApiService from './githubApiService.js';
import NotificationService from './notificationService.js';
import UsageService from './usageService.js';

const USAGE_KIND = 'repository_analysis';
const REUSE_MS = 60 * 60 * 1000;
// 분석 서버의 콜백을 기다리는 시간. 지나면 상태 조회로 직접 확인한 결과를 쓴다.
const CALLBACK_GRACE_MS = 30 * 1000;
// 분석 서버에 작업이 없을 때 유실로 판단하기까지의 시간
const MISSING_JOB_MS = 5 * 60 * 1000;

function assertAnalyzable(repository) {
  if (repository.isPrivate) {
    throw badRequest('공개 저장소만 분석할 수 있습니다.', 'REPOSITORY_ACCESS_DENIED');
  }
  if (repository.isArchived) {
    throw badRequest('보관된 저장소는 기여를 받지 않아 분석할 수 없습니다.', 'REPOSITORY_ARCHIVED');
  }
  if (repository.isDisabled) {
    throw badRequest('비활성화된 저장소는 분석할 수 없습니다.', 'REPOSITORY_DISABLED');
  }
}

// 저장소 분석을 시작한다. 이미 분석 중이거나 방금 끝난 저장소는 사용량을 쓰지 않는다.
async function start({ userId, githubAccessToken, repoUrl }) {
  const { owner, name } = parseRepositoryUrl(repoUrl);
  const info = await GithubApiService.getRepository(owner, name, githubAccessToken);
  assertAnalyzable(info);

  const existing = await Repository.findByGithubId(info.githubRepoId);
  if (existing && isRecentlyCompleted(existing)) {
    await Repository.track(userId, existing.repoId);
    return { repository: existing, isRecentResult: true };
  }

  const { repoId, started } = await UsageService.consume(userId, USAGE_KIND, async () => {
    const id = await Repository.upsert(info);
    await Repository.track(userId, id);
    return { repoId: id, started: await Repository.startAnalysis(id, userId) };
  });

  if (started) {
    runInBackground(prepare({ repoId, info, userId, githubAccessToken }));
  } else {
    // 다른 사용자가 분석하는 중이면 완료 알림만 함께 받는다.
    await UsageService.release(userId, USAGE_KIND);
    runInBackground(FlaskService.requestIndexing(info.htmlUrl, userId));
  }
  return { repository: await Repository.findById(repoId), isRecentResult: false };
}

function isRecentlyCompleted(repository) {
  return (
    repository.analysisStatus === 'completed' &&
    Date.now() - repository.lastAnalyzedAt.getTime() < REUSE_MS
  );
}

function runInBackground(work) {
  work.catch((error) => console.error('백그라운드 작업 실패:', error));
}

// 인덱싱을 먼저 요청하고, 그동안 화면에 보일 정보를 채운다.
async function prepare({ repoId, info, userId, githubAccessToken }) {
  try {
    await FlaskService.requestIndexing(info.htmlUrl, userId);
  } catch (error) {
    await applyResult(await Repository.findById(repoId), {
      status: 'failed',
      errorCode: error.errorType ?? 'INTERNAL_ERROR',
      errorMessage: error.message,
      userIds: [userId],
    });
    return;
  }

  const tasks = {
    언어: syncLanguages(repoId, info, githubAccessToken),
    이슈: syncIssues(repoId, info, githubAccessToken),
    README: syncReadme(repoId, info, githubAccessToken),
    설명: syncDescription(repoId, info),
  };
  const results = await Promise.allSettled(Object.values(tasks));
  Object.keys(tasks).forEach((name, index) => {
    if (results[index].status === 'rejected') {
      console.warn(`${info.fullName} ${name} 정보 실패:`, results[index].reason.message);
    }
  });
}

async function syncLanguages(repoId, info, githubAccessToken) {
  const languages = await GithubApiService.getLanguages(info.fullName, githubAccessToken);
  await Repository.replaceLanguages(repoId, languages);
}

async function syncIssues(repoId, info, githubAccessToken) {
  const { issues, isComplete } = await GithubApiService.getOpenIssues(
    info.fullName,
    githubAccessToken
  );
  await IssueModel.syncOpenIssues(repoId, issues, isComplete);
  if (isComplete) {
    // GitHub의 open_issues_count는 이슈와 PR을 합한 값이다.
    await Repository.update(repoId, {
      issue_total_count: issues.length,
      pr_total_count: Math.max(info.openCount - issues.length, 0),
    });
  }
}

async function syncReadme(repoId, info, githubAccessToken) {
  const [readme, licensePath, repository] = await Promise.all([
    GithubApiService.getReadme(info.fullName, githubAccessToken),
    GithubApiService.getLicensePath(info.fullName, githubAccessToken),
    Repository.findById(repoId),
  ]);
  await Repository.update(repoId, {
    readme_filename: readme?.path ?? null,
    license_filename: licensePath,
  });

  // 내용이 그대로면 다시 요약하지 않는다.
  if (!readme?.content.trim() || readme.sha === repository.readmeSha) return;
  const summary = await FlaskService.summarizeReadme(info.fullName, readme.content);
  await Repository.update(repoId, { readme_summary_gpt: summary, readme_sha: readme.sha });
}

async function syncDescription(repoId, info) {
  const original = info.description?.trim() || null;
  const repository = await Repository.findById(repoId);
  if (original === repository.descriptionOriginal) return;

  if (!original) {
    await Repository.update(repoId, { description: null, description_original: null });
    return;
  }
  // 번역하는 동안이나 실패했을 때는 원문을 보여 준다.
  await Repository.update(repoId, { description: original });
  const translated = await FlaskService.translate(original);
  await Repository.update(repoId, {
    description: translated,
    description_original: original,
  });
}

// 분석 결과를 한 번만 반영한다. 콜백이 두 번 와도 알림과 사용량이 중복되지 않는다.
async function applyResult(repository, result) {
  const succeeded = result.status === 'completed';
  const applied = await Repository.finishAnalysis(repository.repoId, result);
  if (!applied) return false;

  // 실패했거나 새 커밋이 없어 비용이 들지 않은 분석은 사용량을 돌려준다.
  const isUnchanged =
    succeeded && result.commitSha === repository.analyzedCommitSha;
  if ((!succeeded || isUnchanged) && repository.analysisRequestedBy) {
    await UsageService.release(
      repository.analysisRequestedBy,
      USAGE_KIND,
      repository.analysisStartedAt
    );
  }

  await NotificationService.notifyAnalysisResult(result.userIds, {
    repoId: repository.repoId,
    repoName: repository.fullName,
    succeeded,
  });
  return true;
}

async function handleCallback(fullName, result) {
  const repository = await Repository.findByFullName(fullName);
  if (!repository) {
    throw notFound('등록되지 않은 저장소입니다.', 'REPOSITORY_NOT_FOUND');
  }
  return applyResult(repository, result);
}

// 분석 상태를 조회한다. 진행 중이면 분석 서버의 진행률을 함께 돌려준다.
async function getStatus(repoId) {
  const repository = await Repository.findById(repoId);
  if (!repository) {
    throw notFound('저장소를 찾을 수 없습니다.', 'REPOSITORY_NOT_FOUND');
  }
  if (repository.analysisStatus !== 'analyzing') return toStatus(repository);

  let job;
  try {
    job = await FlaskService.getIndexingStatus(repository.fullName);
  } catch (error) {
    // 진행률을 모를 뿐이므로 저장된 상태를 그대로 보여 준다.
    console.warn(`${repository.fullName} 진행률 조회 실패:`, error.message);
    return toStatus(repository);
  }
  const result = resultFromJob(repository, job);
  if (result) {
    await applyResult(repository, result);
    return toStatus(await Repository.findById(repoId));
  }
  return toStatus(repository, job);
}

// 콜백을 받지 못했을 때만 상태 조회 결과로 분석을 끝낸다.
function resultFromJob(repository, job) {
  const elapsed = (time) => Date.now() - new Date(time).getTime();

  if (!job) {
    if (elapsed(repository.analysisStartedAt) < MISSING_JOB_MS) return null;
    return {
      status: 'failed',
      errorCode: 'INDEXING_INTERRUPTED',
      errorMessage: '분석이 중단됐습니다. 다시 요청해주세요.',
      userIds: [],
    };
  }

  const isFinished = job.status === 'completed' || job.status === 'failed';
  // 이전 분석의 결과를 이번 결과로 착각하지 않게 끝난 시간을 비교한다.
  const isCurrent =
    isFinished && new Date(job.completed_at) >= repository.analysisStartedAt;
  if (!isCurrent || elapsed(job.completed_at) < CALLBACK_GRACE_MS) return null;
  return {
    status: job.status,
    errorCode: job.error_code,
    errorMessage: job.error_message,
    commitSha: job.commit_sha,
    userIds: [],
  };
}

function toStatus(repository, job = null) {
  const isRunning = job?.status === 'queued' || job?.status === 'indexing';
  return {
    repoId: repository.repoId,
    name: repository.fullName.split('/')[1],
    fullName: repository.fullName,
    description: repository.description,
    status: repository.analysisStatus,
    progress: repository.analysisStatus === 'completed' ? 100 : isRunning ? job.progress : 0,
    currentStep: isRunning ? job.current_step : null,
    estimatedCompletion: isRunning ? job.estimated_completion : null,
    startedAt: repository.analysisStartedAt,
    completedAt: repository.analysisCompletedAt,
    errorType: repository.analysisErrorCode,
    errorMessage: repository.analysisErrorMessage,
  };
}

export default { start, handleCallback, getStatus, toStatus };
