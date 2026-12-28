import { rateLimit } from 'express-rate-limit';

// IP마다 1분 동안 받을 요청 수를 제한한다.
function limitPerMinute(limit) {
  return rateLimit({
    windowMs: 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      success: false,
      message: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.',
      errorType: 'TOO_MANY_REQUESTS',
    },
  });
}

export const generalLimit = limitPerMinute(300);
export const authLimit = limitPerMinute(30);
