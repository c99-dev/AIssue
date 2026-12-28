import aiServerClient from '../clients/aiServerClient.js';
import githubClient from '../clients/githubClient.js';
import policyModel from '../models/policyModel.js';
import { hashToken } from '../utils/tokens.js';
import usageLimitService from './usageLimitService.js';

// 프로젝트가 AI로 만든 기여를 받는지 확인한다. level이 unknown이면 확인하지 못한 것이다.
async function getPolicy(user, fullName, githubAccessToken) {
  const documents = await githubClient.getPolicyDocuments(fullName, githubAccessToken);
  const policy = await readPolicy(user, documents);
  // 근거로 쓴 문서만 보여 준다. 근거가 없으면 확인한 문서를 모두 보여 준다.
  const cited = documents.filter((document) => document.path === policy.path);
  return { ...policy, documents: cited.length > 0 ? cited : documents };
}

const NO_POLICY = { level: 'unspecified', summary: '', quote: null, path: null };

async function readPolicy(user, documents) {
  if (documents.length === 0) return NO_POLICY;
  const contents = documents.map(({ path, content }) => ({ path, content }));
  const hash = hashToken(JSON.stringify(contents));
  const saved = await policyModel.find(hash);
  if (saved) return saved;

  try {
    const policy = await usageLimitService.consume(user, 'policy_check', () =>
      aiServerClient.readPolicy(contents)
    );
    await policyModel.save(hash, policy);
    return policy;
  } catch (error) {
    // 규칙을 못 읽어도 이슈는 볼 수 있어야 한다.
    console.warn('기여 규칙 확인 실패:', error.message);
    return { ...NO_POLICY, level: 'unknown' };
  }
}

export default { getPolicy };
