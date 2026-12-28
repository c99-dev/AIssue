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

export function formatRemaining(value) {
  if (!value) return '남은 시간 계산 중';
  const minutes = Math.ceil((new Date(value) - Date.now()) / 60_000);
  return minutes > 1 ? `약 ${minutes}분 남음` : '곧 완료';
}
