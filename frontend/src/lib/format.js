export function formatDate(value) {
  if (!value) return '정보 없음';
  return new Date(value).toLocaleDateString('ko-KR');
}

export function formatDateTime(value) {
  if (!value) return '정보 없음';
  return new Date(value).toLocaleString('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

// 문서처럼 줄 번호가 없는 위치도 있다.
export function formatLocation({ path, startLine, endLine }) {
  if (!startLine) return path;
  return startLine === endLine
    ? `${path}:${startLine}`
    : `${path}:${startLine}-${endLine}`;
}

// Gemini 요금은 달러라서 원으로 어림한다.
export const WON_PER_USD = 1_450;

export function formatWon(usd) {
  const won = usd * WON_PER_USD;
  return `₩${won.toLocaleString('ko-KR', {
    maximumFractionDigits: won < 100 ? 1 : 0,
  })}`;
}

export function formatSeconds(milliseconds) {
  return `${(milliseconds / 1000).toFixed(1)}초`;
}

export function formatRemaining(value) {
  if (!value) return '남은 시간 계산 중';
  const minutes = Math.ceil((new Date(value) - Date.now()) / 60_000);
  return minutes > 1 ? `약 ${minutes}분 남음` : '곧 완료';
}
