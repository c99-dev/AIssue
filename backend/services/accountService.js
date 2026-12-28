import githubAuthClient from '../clients/githubAuthClient.js';
import config from '../config.js';
import userModel from '../models/userModel.js';
import usageLimitService from './usageLimitService.js';
import userService from './userService.js';

// 내 정보와 AI 사용량, 분석할 수 있는 저장소 크기. 운영자는 크기 제한이 없어 null이다.
async function getAccount(userId) {
  const user = await userService.getUser(userId);
  return {
    ...user,
    usage: await usageLimitService.getSummary(user),
    maxRepositoryMb: user.isOwner ? null : config.maxRepositoryMb,
  };
}

async function deleteAccount({ userId, githubAccessToken }) {
  await userModel.deleteById(userId);
  if (githubAccessToken) await githubAuthClient.tryRevoke('grant', githubAccessToken);
}

export default { getAccount, deleteAccount };
