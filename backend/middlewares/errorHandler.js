import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: '요청한 주소를 찾을 수 없습니다.',
    errorType: 'ROUTE_NOT_FOUND',
  });
}

// 모든 오류를 응답으로 바꾸는 곳. 예상하지 못한 오류의 내용은 로그에만 남긴다.
export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    if (error.status >= 500) {
      console.error(`${req.method} ${req.path}:`, error.errorType, error.cause ?? '');
    }
    return res.status(error.status).json({
      success: false,
      message: error.message,
      errorType: error.errorType,
    });
  }

  // express-jwt의 인증 실패
  if (error.name === 'UnauthorizedError') {
    return res.status(401).json({
      success: false,
      message: '로그인이 필요합니다.',
      errorType: 'UNAUTHORIZED',
    });
  }

  // JSON 형식 오류, 본문 크기 초과처럼 Express가 상태 코드를 정한 오류
  if (error.expose && error.status >= 400 && error.status < 500) {
    return res.status(error.status).json({
      success: false,
      message: '요청 형식이 올바르지 않습니다.',
      errorType: 'BAD_REQUEST',
    });
  }

  // DB 오류 객체에는 입력값이 든 SQL이 있어 스택만 남긴다.
  console.error(`${req.method} ${req.path}:`, error.stack);
  return res.status(500).json({
    success: false,
    message: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    errorType: 'INTERNAL_ERROR',
  });
}
