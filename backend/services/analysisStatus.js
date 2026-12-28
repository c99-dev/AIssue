// 저장소의 분석 상태와 분석 서버의 작업을 비교해 화면에 보일 상태를 만든다.

// 분석 서버의 콜백을 기다리는 시간. 지나면 상태 조회로 직접 확인한 결과를 쓴다.
const CALLBACK_GRACE_MS = 30 * 1000;
// 분석 서버에 작업이 없을 때 유실로 판단하기까지의 시간
const MISSING_JOB_MS = 5 * 60 * 1000;

const elapsed = (time) => Date.now() - new Date(time).getTime();

// 이전 분석의 결과를 이번 결과로 착각하지 않게 끝난 시간을 비교한다.
function isFinished(repository, job) {
  return (
    (job.status === 'completed' || job.status === 'failed') &&
    new Date(job.completedAt) >= repository.analysisStartedAt
  );
}

// 콜백을 받지 못했다고 볼 수 있을 때만 작업 상태로 만든 분석 결과를 돌려준다.
export function findMissedResult(repository, job) {
  if (!job) {
    if (elapsed(repository.analysisStartedAt) < MISSING_JOB_MS) return null;
    return {
      status: 'failed',
      errorCode: 'INDEXING_INTERRUPTED',
      errorMessage: '분석이 중단됐습니다. 다시 요청해주세요.',
      userIds: [],
    };
  }
  if (!isFinished(repository, job) || elapsed(job.completedAt) < CALLBACK_GRACE_MS) {
    return null;
  }
  const { status, errorCode, errorMessage, commitSha } = job;
  return { status, errorCode, errorMessage, commitSha, userIds: [] };
}

function toProgress(repository, job) {
  if (repository.analysisStatus === 'completed') return { progress: 100 };
  if (job?.status === 'queued' || job?.status === 'indexing') {
    return {
      progress: job.progress,
      currentStep: job.currentStep,
      estimatedCompletion: job.estimatedCompletion,
    };
  }
  if (job && isFinished(repository, job)) {
    return { progress: 99, currentStep: 'README를 요약하는 중' };
  }
  return { progress: 0 };
}

export function toStatus(repository, job = null) {
  return {
    repoId: repository.repoId,
    name: repository.name,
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
