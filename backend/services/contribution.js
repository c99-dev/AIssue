// 이슈에 기여해도 되는지 판단한다. 조회와 저장은 하지 않는다.

// 앞에 있을수록 기여하기 어렵다.
const LEVELS = ['blocked', 'caution', 'ok'];

const toLink = (pull) => ({ label: `#${pull.number} ${pull.title}`, url: pull.htmlUrl });
const formatDate = (value) => new Date(value).toISOString().slice(0, 10);

function checkState(repository, issue) {
  if (repository.isArchived) {
    return { level: 'blocked', message: '보관된 저장소라 기여를 받지 않습니다.' };
  }
  if (issue.state !== 'open') {
    return { level: 'blocked', message: '이미 닫힌 이슈입니다.' };
  }
  return { level: 'ok', message: '열려 있습니다.' };
}

function checkSubmission({ acceptsPullRequests, isPullRequestLimited }) {
  if (!acceptsPullRequests) {
    return { level: 'blocked', message: '이 저장소는 PR을 받지 않습니다.' };
  }
  if (isPullRequestLimited) {
    return {
      level: 'caution',
      message: '협력자만 PR을 열 수 있습니다. 고칠 방법을 이슈에 댓글로 먼저 제안하세요.',
    };
  }
  return { level: 'ok', message: '누구나 PR을 열 수 있습니다.' };
}

function checkPullRequests(pullRequests) {
  const fixes = pullRequests.filter((pull) => pull.isFix);
  const merged = fixes.filter((pull) => pull.state === 'merged');
  if (merged.length > 0) {
    return {
      level: 'blocked',
      message: '이 이슈를 고치는 PR이 이미 병합됐습니다.',
      links: merged.map(toLink),
    };
  }
  // 이슈를 고치면서도 GitHub에 연결하지 않고 언급만 한 PR이 많다.
  const open = pullRequests.filter((pull) => pull.state === 'open');
  if (open.length > 0) {
    const updatedAt = open.map((pull) => formatDate(pull.updatedAt)).sort().at(-1);
    const found = open.some((pull) => pull.isFix)
      ? '이 이슈를 고치는 PR이 열려 있습니다.'
      : '이 이슈를 언급한 PR이 열려 있습니다. 같은 문제를 고치는지 먼저 확인하세요.';
    return {
      level: 'caution',
      message: `${found} 마지막 갱신은 ${updatedAt}입니다.`,
      links: open.map(toLink),
    };
  }
  const related = [...fixes, ...pullRequests.filter((pull) => !pull.isFix)];
  if (related.length > 0) {
    return {
      level: 'ok',
      message: '열려 있는 PR은 없습니다. 이 이슈를 다룬 PR을 먼저 읽어 보세요.',
      links: related.map(toLink),
    };
  }
  return { level: 'ok', message: '연결된 PR이 없습니다.' };
}

function checkAssignees(assignees) {
  return assignees.length > 0
    ? {
        level: 'caution',
        message: `담당자가 있습니다. (${assignees.join(', ')}) 진행 중인지 댓글로 먼저 물어보세요.`,
      }
    : { level: 'ok', message: '담당자가 없습니다.' };
}

const POLICY_CHECKS = {
  prohibited: {
    level: 'caution',
    message: 'AI로 만든 코드를 받지 않습니다. 분석은 이해하는 데만 쓰고 코드는 직접 작성하세요.',
  },
  conditional: { level: 'caution', message: 'AI를 쓸 때 지켜야 할 규칙이 있습니다.' },
  unspecified: { level: 'ok', message: '기여 문서에서 AI 사용 규칙을 찾지 못했습니다.' },
  unknown: {
    level: 'caution',
    message: 'AI 사용 규칙을 확인하지 못했습니다. 기여 문서를 직접 확인하세요.',
  },
};

function checkPolicy(policy) {
  const { level, message } = POLICY_CHECKS[policy.level];
  return {
    kind: 'aiPolicy',
    level,
    message: policy.level === 'conditional' ? policy.summary || message : message,
    quote: policy.quote,
    links: policy.documents.map(({ path, htmlUrl }) => ({ label: path, url: htmlUrl })),
  };
}

const withDefaults = (checks) =>
  checks.map((check) => ({ quote: null, links: [], ...check }));

// 이슈와 관계없이 저장소에 정해진 조건
export const checkRepository = (repository, policy) =>
  withDefaults([
    { kind: 'submission', ...checkSubmission(repository) },
    checkPolicy(policy),
  ]);

export function judgeContribution({ repository, issue, pullRequests, policy }) {
  const checks = withDefaults([
    { kind: 'state', ...checkState(repository, issue) },
    { kind: 'pullRequests', ...checkPullRequests(pullRequests) },
    { kind: 'assignees', ...checkAssignees(issue.assignees) },
    ...checkRepository(repository, policy),
  ]);
  const level = LEVELS.find((item) => checks.some((check) => check.level === item));
  return { level, checks };
}
