const COLORS = {
  JavaScript: '#f1e05a',
  TypeScript: '#2b7489',
  Python: '#3572A5',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  Go: '#00ADD8',
  Rust: '#dea584',
  PHP: '#4F5D95',
  Ruby: '#701516',
  Swift: '#ffac45',
  Kotlin: '#F18E33',
  HTML: '#e34c26',
  CSS: '#1572B6',
  Shell: '#89e051',
  Assembly: '#6E4C13',
  'Jupyter Notebook': '#DA5B0B',
  XML: '#0060ac',
  Gradle: '#02303a',
  Perl: '#0298c3',
};

const EXTENSIONS = {
  c: 'c',
  cpp: 'cpp',
  cs: 'csharp',
  css: 'css',
  dart: 'dart',
  go: 'go',
  html: 'html',
  java: 'java',
  js: 'javascript',
  json: 'json',
  jsx: 'javascript',
  kt: 'kotlin',
  md: 'markdown',
  php: 'php',
  py: 'python',
  rb: 'ruby',
  rs: 'rust',
  sh: 'bash',
  sql: 'sql',
  swift: 'swift',
  ts: 'typescript',
  tsx: 'typescript',
  yaml: 'yaml',
  yml: 'yaml',
};

export const getLanguageColor = (language) => COLORS[language] ?? '#8b5cf6';

// 코드 강조에 쓸 언어 이름. 모르는 확장자면 빈 문자열이다.
export const getCodeLanguage = (path) =>
  EXTENSIONS[path.split('.').pop().toLowerCase()] ?? '';
