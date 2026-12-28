import RepositoryAnalysisService from '../services/repositoryAnalysisService.js';
import { badRequest } from '../utils/errors.js';

// Flask 분석 서버가 인덱싱을 마치고 부르는 콜백
async function handleAnalysisComplete(req, res) {
  const {
    repo_name: fullName,
    status,
    commit_sha: commitSha,
    error_code: errorCode,
    error_message: errorMessage,
    user_ids: userIds,
  } = req.body ?? {};

  if (
    typeof fullName !== 'string' ||
    !['completed', 'failed'].includes(status) ||
    !Array.isArray(userIds) ||
    !userIds.every(Number.isSafeInteger)
  ) {
    throw badRequest('분석 결과 형식이 올바르지 않습니다.');
  }

  const applied = await RepositoryAnalysisService.handleCallback(fullName, {
    status,
    commitSha,
    errorCode,
    errorMessage,
    userIds,
  });
  res.json({ success: true, applied });
}

export default { handleAnalysisComplete };
