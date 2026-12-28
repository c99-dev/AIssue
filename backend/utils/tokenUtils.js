import crypto from 'node:crypto';

export function generateToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// 비교 시간으로 값을 추측할 수 없게 해시끼리 비교한다.
export function isSameToken(given, expected) {
  if (typeof given !== 'string' || !given || !expected) return false;
  return crypto.timingSafeEqual(
    Buffer.from(hashToken(given)),
    Buffer.from(hashToken(expected))
  );
}
