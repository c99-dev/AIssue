// 화면이 다른 색으로 깜빡이지 않도록 그리기 전에 테마를 정한다.
// CSP가 HTML 안의 스크립트를 막으므로 파일로 둔다.
const theme = localStorage.getItem('theme');
const isDark =
  theme === 'dark' ||
  (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.classList.toggle('dark', isDark);
