import repositoryAnalysisService from '../services/repositoryAnalysisService.js';
import { badRequest } from '../utils/errors.js';

// 분석 서버가 인덱싱을 마치고 부르는 콜백
async function finishAnalysis(req, res) {
  const { repository, status, user_ids: userIds } = req.body ?? {};
  if (
    typeof repository !== 'string' ||
    !['completed', 'failed'].includes(status) ||
    !Array.isArray(userIds) ||
    !userIds.every(Number.isSafeInteger)
  ) {
    throw badRequest('분석 결과 형식이 올바르지 않습니다.');
  }

  const isApplied = await repositoryAnalysisService.finish(repository, {
    status,
    commitSha: req.body.commit_sha,
    errorCode: req.body.error_code,
    errorMessage: req.body.error_message,
    userIds,
  });
  res.json({ data: { isApplied } });
}

export default { finishAnalysis };
