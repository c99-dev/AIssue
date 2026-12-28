import { badRequest } from './errors.js';

const OWNER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,38}$/;
const NAME_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

// GitHub 주소와 분석 서버의 경로에 넣으므로 이름에 쓸 수 있는 문자만 받는다.
export function parseRepository({ owner, name }) {
  if (
    !OWNER_PATTERN.test(owner) ||
    !NAME_PATTERN.test(name) ||
    name === '.' ||
    name === '..'
  ) {
    throw badRequest('GitHub 저장소 이름이 올바르지 않습니다.', 'INVALID_REPOSITORY');
  }
  return { owner, name };
}

// 경로와 쿼리로 받은 번호를 확인한다.
export function parseId(value, label) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw badRequest(`${label}이(가) 올바르지 않습니다.`);
  }
  return id;
}

export function parsePaging(query, maxLimit = 100) {
  const limit = Number(query.limit ?? 20);
  const offset = Number(query.offset ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    throw badRequest(`limit은 1부터 ${maxLimit}까지 쓸 수 있습니다.`);
  }
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw badRequest('offset은 0 이상이어야 합니다.');
  }
  return { limit, offset };
}

export function parseDays(value = 30, maxDays = 365) {
  const days = Number(value);
  if (!Number.isInteger(days) || days < 1 || days > maxDays) {
    throw badRequest(`days는 1부터 ${maxDays}까지 쓸 수 있습니다.`);
  }
  return days;
}

export function parseText(value, label, maxLength) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw badRequest(`${label}을(를) 입력해주세요.`);
  if (text.length > maxLength) {
    throw badRequest(`${label}은(는) ${maxLength}자를 넘을 수 없습니다.`);
  }
  return text;
}

export function parseBoolean(value, label) {
  if (typeof value !== 'boolean') {
    throw badRequest(`${label}은(는) true 또는 false여야 합니다.`);
  }
  return value;
}
