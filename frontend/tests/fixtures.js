export const analysis = {
  summary: '너비를 바꿀 수 없습니다.',
  discussion: '',
  cause: '너비가 고정돼 있습니다.',
  approach: '인자를 추가합니다.',
  verification: '',
  files: [
    { path: 'src/a.py', reason: '너비를 계산한다.', githubUrl: 'https://a' },
  ],
  tests: [],
  snippets: [],
  changes: [],
  changeStatus: 'none',
  steps: [],
  commitSha: 'a'.repeat(40),
  analyzedAt: '2026-12-29T00:00:00Z',
  isExample: false,
  staleReasons: [],
  contribution: null,
};

export const contribution = {
  level: 'caution',
  checks: [
    {
      kind: 'state',
      level: 'ok',
      message: '열려 있습니다.',
      quote: null,
      links: [],
    },
    {
      kind: 'aiPolicy',
      level: 'caution',
      message: 'AI로 만든 코드를 받지 않습니다.',
      quote: 'No AI.',
      links: [{ label: 'CONTRIBUTING.md', url: 'https://c' }],
    },
  ],
};

export const issue = {
  issueId: 1,
  repoFullName: 'pallets/click',
  githubIssueNumber: 7,
  title: '너비를 바꿀 수 없음',
  body: '이슈 본문입니다.',
  author: 'reporter',
  state: 'open',
  labels: [],
  htmlUrl: 'https://github.com/pallets/click/issues/7',
  createdAtGithub: '2026-12-01T00:00:00Z',
  isPinned: false,
  comments: [],
  contribution,
  analysis: null,
  isAnalyzing: false,
  analysisBlock: null,
};
