import config from '../config.js';
import UserModel from '../models/User.js';
import UsageService from '../services/usageService.js';

// 내 정보, AI 사용량, 분석할 수 있는 저장소 크기. 운영자는 크기 제한이 없어 null이다.
async function getAccount(req, res) {
  const user = await UserModel.getById(req.user.userId);
  res.json({
    success: true,
    data: {
      ...user,
      usage: await UsageService.getSummary(user),
      sizeLimits: user.isOwner ? null : config.sizeLimits,
    },
  });
}

export default { getAccount };
