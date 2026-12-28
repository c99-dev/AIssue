import config from '../config.js';
import IssueModel from '../models/Issue.js';
import Repository from '../models/Repository.js';
import UserModel from '../models/User.js';
import { badRequest, notFound } from '../utils/errors.js';
import { parseRepositoryUrl } from '../utils/validators.js';
import FlaskService from './flaskService.js';
import GithubApiService from './githubApiService.js';
import NotificationService from './notificationService.js';
import UsageService from './usageService.js';

const USAGE_KIND = 'repository_analysis';
// 분석 서버의 콜백을 기다리는 시간. 지나면 상태 조회로 직접 확인한 결과를 쓴다.
const CALLBACK_GRACE_MS = 30 * 1000;
// 분석 서버에 작업이 없을 때 유실로 판단하기까지의 시간
const MISSING_JOB_MS = 5 * 60 * 1000;

// 결과를 반영하는 중인 저장소. 콜백과 상태 조회가 겹쳐도 한 번만 반영한다.
const applying = new Map();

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

// 이력까지 합한 크기라 정확하지 않다. 내려받을 필요도 없이 큰 저장소만 거르고,
// 비용이 드는 코드의 크기는 분석 서버가 확인한다.
function assertSizeAllowed(repository) {
  const { repositoryMb } = config.sizeLimits;
  if (repository.sizeMb > repositoryMb) {
    throw badRequest(
      `${repositoryMb}MB가 넘는 저장소는 분석할 수 없습니다. (현재 ${Math.round(repository.sizeMb)}MB)`,
      'REPOSITORY_SIZE_EXCEEDED'
    );
  }
}

// 저장소 분석을 시작한다. 이미 분석한 저장소는 누가 요청해도 저장된 결과를 쓰고,
// 새 커밋을 다시 분석하는 일은 운영자만 할 수 있다.
async function start({ userId, githubAccessToken, repoUrl }) {
  const { owner, name } = parseRepositoryUrl(repoUrl);
  const [user, info] = await Promise.all([
    UserModel.getById(userId),
    GithubApiService.getRepository(owner, name, githubAccessToken),
  ]);
  assertAnalyzable(info);

  if (!user.isOwner) {
    const existing = await Repository.findByGithubId(info.githubRepoId);
    if (existing?.lastAnalyzedAt) {
      await Repository.track(userId, existing.repoId);
      return { repository: existing, isExistingResult: true };
    }
    assertSizeAllowed(info);
  }

  const { repoId, started } = await UsageService.consume(userId, USAGE_KIND, async () => {
    const id = await Repository.upsert(info);
    await Repository.track(userId, id);
    return { repoId: id, started: await Repository.startAnalysis(id, userId) };
  });

  const options = {
    userId,
    maxSourceMb: user.isOwner ? undefined : config.sizeLimits.sourceMb,
  };
  if (started) {
    runInBackground(prepare({ repoId, info, options, githubAccessToken }));
  } else {
    // 다른 사용자가 분석하는 중이면 완료 알림만 함께 받는다.
    await UsageService.release(user, USAGE_KIND);
    runInBackground(FlaskService.requestIndexing(info.htmlUrl, options));
  }
  return { repository: await Repository.findById(repoId), isExistingResult: false };
}

function runInBackground(work) {
  work.catch((error) => console.error('백그라운드 작업 실패:', error));
}

// 여러 작업을 함께 실행한다. 일부가 실패해도 나머지 정보는 보여 줄 수 있어 기록만 한다.
async function runAll(fullName, tasks) {
  const results = await Promise.allSettled(Object.values(tasks));
  Object.keys(tasks).forEach((name, index) => {
    if (results[index].status === 'rejected') {
      console.warn(`${fullName} ${name} 정보 실패:`, results[index].reason.message);
    }
  });
}

// 인덱싱을 먼저 요청하고, 그동안 GitHub에서 화면에 보일 정보를 가져온다.
async function prepare({ repoId, info, options, githubAccessToken }) {
  try {
    await FlaskService.requestIndexing(info.htmlUrl, options);
  } catch (error) {
    await applyResult(await Repository.findById(repoId), {
      status: 'failed',
      errorCode: error.errorType ?? 'INTERNAL_ERROR',
      errorMessage: error.message,
      userIds: [options.userId],
    });
    return;
  }

  await runAll(info.fullName, {
    언어: syncLanguages(repoId, info, githubAccessToken),
    이슈: syncIssues(repoId, info, githubAccessToken),
    문서: syncDocumentPaths(repoId, info, githubAccessToken),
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

async function syncDocumentPaths(repoId, info, githubAccessToken) {
  const [readmePath, licensePath] = await Promise.all([
    GithubApiService.getReadmePath(info.fullName, githubAccessToken),
    GithubApiService.getLicensePath(info.fullName, githubAccessToken),
  ]);
  await Repository.update(repoId, {
    readme_filename: readmePath,
    license_filename: licensePath,
  });
}

// 요약과 번역은 분석에 성공한 뒤에 만든다. 먼저 만들면 거부한 저장소에도 비용이 든다.
async function describe({ repoId, fullName, description, descriptionOriginal }) {
  await runAll(fullName, {
    README: summarizeReadme(repoId, fullName),
    // 두 값이 다르면 이미 번역한 설명이다.
    ...(description &&
      description === descriptionOriginal && {
        설명: translateDescription(repoId, description),
      }),
  });
}

async function summarizeReadme(repoId, fullName) {
  const summary = await FlaskService.summarizeReadme(fullName);
  await Repository.update(repoId, { readme_summary_gpt: summary });
}

async function translateDescription(repoId, description) {
  await Repository.update(repoId, {
    description: await FlaskService.translate(description),
  });
}

function applyResult(repository, result) {
  const { repoId } = repository;
  if (!applying.has(repoId)) {
    const work = applyOnce(repository, result).finally(() => applying.delete(repoId));
    applying.set(repoId, work);
  }
  return applying.get(repoId);
}

// 분석 중인 저장소에만 결과를 반영해 알림과 사용량이 중복되지 않게 한다.
async function applyOnce(repository, result) {
  if (repository.analysisStatus !== 'analyzing') return false;
  const succeeded = result.status === 'completed';
  if (succeeded) await describe(repository);
  if (!(await Repository.finishAnalysis(repository.repoId, result))) return false;

  if (!succeeded && repository.analysisRequestedBy) {
    const user = await UserModel.findById(repository.analysisRequestedBy);
    if (user) await UsageService.release(user, USAGE_KIND, repository.analysisStartedAt);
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

  if (!isFinished(repository, job) || elapsed(job.completed_at) < CALLBACK_GRACE_MS) {
    return null;
  }
  return {
    status: job.status,
    errorCode: job.error_code,
    errorMessage: job.error_message,
    commitSha: job.commit_sha,
    userIds: [],
  };
}

// 이전 분석의 결과를 이번 결과로 착각하지 않게 끝난 시간을 비교한다.
function isFinished(repository, job) {
  return (
    (job.status === 'completed' || job.status === 'failed') &&
    new Date(job.completed_at) >= repository.analysisStartedAt
  );
}

// 분석 서버의 작업에서 화면에 보일 진행률을 고른다.
function toProgress(repository, job) {
  if (repository.analysisStatus === 'completed') return { progress: 100 };
  if (job?.status === 'queued' || job?.status === 'indexing') {
    return {
      progress: job.progress,
      currentStep: job.current_step,
      estimatedCompletion: job.estimated_completion,
    };
  }
  if (job && isFinished(repository, job)) {
    return { progress: 99, currentStep: 'README를 요약하는 중' };
  }
  return { progress: 0 };
}

function toStatus(repository, job = null) {
  return {
    repoId: repository.repoId,
    name: repository.fullName.split('/')[1],
    fullName: repository.fullName,
    description: repository.description,
    status: repository.analysisStatus,
    currentStep: null,
    estimatedCompletion: null,
    ...toProgress(repository, job),
    startedAt: repository.analysisStartedAt,
    completedAt: repository.analysisCompletedAt,
    errorType: repository.analysisErrorCode,
    errorMessage: repository.analysisErrorMessage,
  };
}

export default { start, handleCallback, getStatus, toStatus };
