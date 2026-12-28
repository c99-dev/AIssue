import aiServerClient from '../clients/aiServerClient.js';
import githubClient from '../clients/githubClient.js';
import config from '../config.js';
import repositoryModel from '../models/repositoryModel.js';
import trackedRepositoryModel from '../models/trackedRepositoryModel.js';
import userModel from '../models/userModel.js';
import { badRequest, notFound } from '../utils/errors.js';
import { findMissedResult, toStatus } from './analysisStatus.js';
import notificationService from './notificationService.js';
import repositoryService from './repositoryService.js';
import repositorySyncService from './repositorySyncService.js';
import usageLimitService from './usageLimitService.js';
import userService, { withRole } from './userService.js';

const USAGE_KIND = 'repository_analysis';

// 결과를 반영하는 중인 저장소. 콜백과 상태 조회가 겹쳐도 한 번만 반영한다.
const applying = new Map();

function assertAnalyzable(info) {
  if (info.isPrivate) {
    throw badRequest('공개 저장소만 분석할 수 있습니다.', 'REPOSITORY_ACCESS_DENIED');
  }
  if (info.isArchived) {
    throw badRequest('보관된 저장소는 기여를 받지 않아 분석할 수 없습니다.', 'REPOSITORY_ARCHIVED');
  }
  if (info.isDisabled) {
    throw badRequest('비활성화된 저장소는 분석할 수 없습니다.', 'REPOSITORY_DISABLED');
  }
}

// 이력까지 합한 크기라 정확하지 않다. 내려받을 필요도 없이 큰 저장소만 거르고,
// 비용이 드는 코드의 크기는 분석 서버가 확인한다.
function assertSizeAllowed(info) {
  const { repositoryMb } = config.sizeLimits;
  if (info.sizeMb > repositoryMb) {
    throw badRequest(
      `${repositoryMb}MB가 넘는 저장소는 분석할 수 없습니다. (현재 ${Math.round(info.sizeMb)}MB)`,
      'REPOSITORY_SIZE_EXCEEDED'
    );
  }
}

// 저장소 분석을 시작한다. 이미 분석한 저장소는 누가 요청해도 저장된 결과를 쓰고,
// 새 커밋을 다시 분석하는 일은 운영자만 할 수 있다.
async function start({ userId, githubAccessToken, owner, name }) {
  const [user, info] = await Promise.all([
    userService.getUser(userId),
    githubClient.getRepository(owner, name, githubAccessToken),
  ]);
  assertAnalyzable(info);

  if (!user.isOwner) {
    const existing = await repositoryModel.findByGithubId(info.githubRepoId);
    if (existing?.lastAnalyzedAt) {
      await trackedRepositoryModel.add(userId, existing.repoId);
      return { ...toStatus(existing), isExistingResult: true };
    }
    assertSizeAllowed(info);
  }

  const { repoId, started } = await usageLimitService.consume(userId, USAGE_KIND, async () => {
    const id = await repositoryModel.upsert(info);
    await trackedRepositoryModel.add(userId, id);
    return { repoId: id, started: await repositoryModel.startAnalysis(id, userId) };
  });

  const options = {
    userId,
    maxSourceMb: user.isOwner ? undefined : config.sizeLimits.sourceMb,
  };
  if (started) {
    runInBackground(prepare({ repoId, info, options, githubAccessToken }));
  } else {
    // 다른 사용자가 분석하는 중이면 완료 알림만 함께 받는다.
    await usageLimitService.release(user, USAGE_KIND);
    runInBackground(aiServerClient.requestIndexing(info.fullName, options));
  }
  const repository = await repositoryModel.findById(repoId);
  return { ...toStatus(repository), isExistingResult: false };
}

function runInBackground(work) {
  work.catch((error) => console.error('백그라운드 작업 실패:', error));
}

// 인덱싱을 먼저 요청하고, 그동안 GitHub에서 화면에 보일 정보를 가져온다.
async function prepare({ repoId, info, options, githubAccessToken }) {
  try {
    await aiServerClient.requestIndexing(info.fullName, options);
  } catch (error) {
    await applyResult(await repositoryModel.findById(repoId), {
      status: 'failed',
      errorCode: error.errorType ?? 'INTERNAL_ERROR',
      errorMessage: error.message,
      userIds: [options.userId],
    });
    return;
  }
  await repositorySyncService.syncFromGithub(repoId, info, githubAccessToken);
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
  if (succeeded) await repositorySyncService.describe(repository);
  if (!(await repositoryModel.finishAnalysis(repository.repoId, result))) return false;

  if (!succeeded && repository.analysisRequestedBy) {
    const user = withRole(await userModel.findById(repository.analysisRequestedBy));
    if (user) {
      await usageLimitService.release(user, USAGE_KIND, repository.analysisStartedAt);
    }
  }

  await notificationService.notifyAnalysisResult(result.userIds, {
    repoId: repository.repoId,
    repoName: repository.fullName,
    succeeded,
  });
  return true;
}

// 분석 서버의 콜백을 반영한다. 이미 반영한 결과면 false를 돌려준다.
async function finish(fullName, result) {
  const repository = await repositoryModel.findByFullName(fullName);
  if (!repository) {
    throw notFound('등록되지 않은 저장소입니다.', 'REPOSITORY_NOT_FOUND');
  }
  return applyResult(repository, result);
}

// 분석 상태를 조회한다. 진행 중이면 분석 서버의 진행률을 함께 돌려준다.
async function getStatus(repoId) {
  const repository = await repositoryService.getRepository(repoId);
  if (repository.analysisStatus !== 'analyzing') return toStatus(repository);

  let job;
  try {
    job = await aiServerClient.getIndexingJob(repository.fullName);
  } catch (error) {
    // 진행률을 모를 뿐이므로 저장된 상태를 그대로 보여 준다.
    console.warn(`${repository.fullName} 진행률 조회 실패:`, error.message);
    return toStatus(repository);
  }
  const missed = findMissedResult(repository, job);
  if (!missed) return toStatus(repository, job);
  await applyResult(repository, missed);
  return toStatus(await repositoryModel.findById(repoId));
}

async function getInProgress(userId) {
  const repositories = await trackedRepositoryModel.findInProgress(userId);
  return repositories.map((repository) => toStatus(repository));
}

export default { start, finish, getStatus, getInProgress };
