import config from '../config.js';
import usageCountModel from '../models/usageCountModel.js';
import { AppError } from '../utils/errors.js';

const LABELS = {
  issue_analysis: '이슈 분석',
  chat_message: 'AI 질문',
  policy_check: '기여 규칙 확인',
};

function assertWithinLimits(kind, usage) {
  const { lifetime, daily } = config.limits[kind];
  const exceeded = (message) => new AppError(429, 'USAGE_LIMIT_EXCEEDED', message);

  if (usage.lifetime >= lifetime) {
    throw exceeded(
      `${LABELS[kind]}은 계정마다 ${lifetime}번만 할 수 있습니다. 이미 모두 사용했습니다.`
    );
  }
  if (usage.daily >= daily) {
    throw exceeded(
      `오늘 서비스 전체의 ${LABELS[kind]} 한도에 도달했습니다. 내일 다시 이용해주세요.`
    );
  }
}

// AI를 부르기 전에 사용량을 먼저 올린다. 나중에 올리면 동시에 보낸 요청이 한도를 넘는다.
async function reserve(user, kind) {
  if (user.isOwner) return;
  await usageCountModel.increase(user.githubId, kind, (usage) =>
    assertWithinLimits(kind, usage)
  );
}

async function release(user, kind, usedAt) {
  if (user.isOwner) return;
  await usageCountModel.decrease(user.githubId, kind, usedAt);
}

// 작업이 실패하면 사용량을 돌려준다.
async function consume(user, kind, work) {
  // 작업하는 동안 날짜가 바뀌어도 올린 날의 횟수를 돌려준다.
  const usedAt = new Date();
  await reserve(user, kind);
  try {
    return await work();
  } catch (error) {
    await release(user, kind, usedAt);
    throw error;
  }
}

// 종류마다 쓴 횟수와 평생 한도. 한도가 null이면 제한이 없다.
async function getSummary(user) {
  const used = await usageCountModel.findLifetime(user.githubId);
  return Object.entries(config.limits)
    .filter(([, limits]) => limits.lifetime !== Infinity)
    .map(([kind, { lifetime }]) => ({
      kind,
      used: used[kind] ?? 0,
      limit: user.isOwner ? null : lifetime,
    }));
}

export default { consume, getSummary };
