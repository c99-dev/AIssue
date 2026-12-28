import config from '../config.js';
import userModel from '../models/userModel.js';
import { AppError } from '../utils/errors.js';

// 운영자는 횟수와 저장소 크기 제한을 받지 않는다.
export function withRole(user) {
  return user && { ...user, isOwner: user.githubId === config.ownerGithubId };
}

// 로그인한 사용자를 찾는다. 계정을 지운 뒤에도 access token은 잠시 유효하다.
async function getUser(userId) {
  const user = await userModel.findById(userId);
  if (!user) {
    throw new AppError(401, 'SESSION_EXPIRED', '계정을 찾을 수 없습니다. 다시 로그인해주세요.');
  }
  return withRole(user);
}

export default { getUser };
