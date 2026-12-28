import UserModel from '../models/User.js';
import UsageService from '../services/usageService.js';
import { notFound } from '../utils/errors.js';

// 내 정보, 플랜, 이번 달과 오늘의 AI 사용량
async function getAccount(req, res) {
  const user = await UserModel.findById(req.user.userId);
  if (!user) throw notFound('사용자를 찾을 수 없습니다.', 'USER_NOT_FOUND');
  res.json({
    success: true,
    data: { ...user, usage: await UsageService.getSummary(user.userId) },
  });
}

export default { getAccount };
