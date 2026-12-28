import config from '../config.js';
import UsageModel from '../models/Usage.js';
import { AppError } from '../utils/errors.js';

const LABELS = {
  repository_analysis: '저장소 분석',
  issue_analysis: '이슈 분석',
  chat_message: 'AI 질문',
};

function assertWithinLimits(kind, usage) {
  const limits = config.limits[kind];
  const monthly = usage.isProPlan ? limits.monthlyPro : limits.monthlyFree;
  const exceeded = (message) =>
    new AppError(429, 'USAGE_LIMIT_EXCEEDED', message);

  if (monthly !== undefined && usage.monthly >= monthly) {
    throw exceeded(`이번 달 ${LABELS[kind]} 한도(${monthly}회)를 모두 사용했습니다.`);
  }
  if (usage.daily >= limits.daily) {
    throw exceeded(`오늘 ${LABELS[kind]} 한도(${limits.daily}회)를 모두 사용했습니다.`);
  }
  if (usage.total >= limits.total) {
    throw exceeded(
      `오늘 서비스 전체의 ${LABELS[kind]} 한도에 도달했습니다. 내일 다시 이용해주세요.`
    );
  }
}

// AI를 부르기 전에 사용량을 먼저 올린다. 나중에 올리면 동시에 보낸 요청이 한도를 넘는다.
async function reserve(userId, kind) {
  await UsageModel.increase(userId, kind, (usage) =>
    assertWithinLimits(kind, usage)
  );
}

async function release(userId, kind, usedAt = new Date()) {
  await UsageModel.decrease(userId, kind, usedAt);
}

// 작업이 실패하면 사용량을 돌려준다.
async function consume(userId, kind, work) {
  await reserve(userId, kind);
  try {
    return await work();
  } catch (error) {
    await release(userId, kind);
    throw error;
  }
}

async function getSummary(userId) {
  const { isProPlan, daily, monthly } = await UsageModel.findSummary(userId);
  return Object.entries(config.limits).map(([kind, limits]) => ({
    kind,
    dailyUsed: daily[kind] ?? 0,
    dailyLimit: limits.daily,
    monthlyUsed: monthly[kind] ?? 0,
    monthlyLimit: (isProPlan ? limits.monthlyPro : limits.monthlyFree) ?? null,
  }));
}

export default { reserve, release, consume, getSummary };
