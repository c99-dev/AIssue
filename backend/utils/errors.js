// 응답 코드와 연결되는 오류. 컨트롤러에서 잡지 않으면 errorHandler가 응답으로 바꾼다.
// errorType은 화면이 실패 원인을 구분하는 데 쓰므로 문구 대신 이 값으로 판단한다.
export class AppError extends Error {
  constructor(status, errorType, message, options) {
    super(message, options);
    this.name = 'AppError';
    this.status = status;
    this.errorType = errorType;
  }
}

export const badRequest = (message, errorType = 'VALIDATION_ERROR') =>
  new AppError(400, errorType, message);

export const notFound = (message, errorType = 'NOT_FOUND') =>
  new AppError(404, errorType, message);
