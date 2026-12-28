import githubClient from '../clients/githubClient.js';
import config from '../config.js';
import userModel from '../models/userModel.js';
import { AppError } from '../utils/errors.js';
import usageLimitService from './usageLimitService.js';
import userService from './userService.js';

// 내 정보, AI 사용량, 분석할 수 있는 저장소 크기. 운영자는 크기 제한이 없어 null이다.
async function getAccount(userId) {
  const user = await userService.getUser(userId);
  return {
    ...user,
    usage: await usageLimitService.getSummary(user),
    sizeLimits: user.isOwner ? null : config.sizeLimits,
  };
}

async function deleteAccount({ userId, githubAccessToken }) {
  await userModel.deleteById(userId);
  if (githubAccessToken) await githubClient.tryRevoke('grant', githubAccessToken);
}

async function getEmailSetting(userId) {
  const setting = await userModel.findEmailSetting(userId);
  return {
    isAvailable: config.mail.enabled && Boolean(setting?.email),
    isEnabled: Boolean(setting?.isEnabled),
  };
}

async function updateEmailSetting(userId, isEnabled) {
  if (isEnabled && !config.mail.enabled) {
    throw new AppError(503, 'EMAIL_DISABLED', '지금은 메일 알림을 제공하지 않습니다.');
  }
  await userModel.updateEmailSetting(userId, isEnabled);
}

export default { getAccount, deleteAccount, getEmailSetting, updateEmailSetting };
