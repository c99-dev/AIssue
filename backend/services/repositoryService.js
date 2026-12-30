import githubClient from '../clients/githubClient.js';
import licenseModel from '../models/licenseModel.js';
import { checkRepository } from './contribution.js';
import policyService from './policyService.js';
import userService from './userService.js';

// 이슈를 고르기 전에 볼 저장소 정보와 기여 규칙
async function getRepository({ userId, owner, name, githubAccessToken }) {
  const [user, repository] = await Promise.all([
    userService.getUser(userId),
    githubClient.getRepository(owner, name, githubAccessToken),
  ]);
  const [policy, license] = await Promise.all([
    policyService.getPolicy(user, repository.fullName, githubAccessToken),
    licenseModel.findBySpdxId(repository.licenseSpdxId),
  ]);
  return { ...repository, license, checks: checkRepository(repository, policy) };
}

const getAvailableIssues = ({ owner, name, githubAccessToken, ...filter }) =>
  githubClient.searchAvailableIssues(`${owner}/${name}`, filter, githubAccessToken);

export default { getRepository, getAvailableIssues };
