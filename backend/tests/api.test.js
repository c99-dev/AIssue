import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { INTERNAL_TOKEN, OWNER_GITHUB_ID, startEnvironment, waitFor } from './environment.js';

const ISSUE_PATH = '/repositories/pallets/flask/issues/1';
const COMMIT = 'a'.repeat(40);
const COMPARE = `GET /repos/pallets/flask/compare/${COMMIT}...HEAD`;
const ANALYZE = 'POST /repositories/pallets/flask/issue-analysis';
const CHAT = 'POST /repositories/pallets/flask/chat';
const POLICY = 'POST /contribution-policy';
const RESULT = {
  summary: '요약',
  discussion: '',
  cause: '원인',
  approach: '방향',
  verification: '확인',
  files: [{ path: 'src/a.py', reason: '고칠 곳', github_url: 'https://github.com/a' }],
  tests: [],
  snippets: [{ path: 'src/a.py', start_line: 3, end_line: 9, code: 'x = 1', explanation: '' }],
  changes: [{ path: 'src/a.py', diff: '--- a/src/a.py\n', is_syntax_checked: true }],
  change_status: 'applied',
  steps: [{ type: 'search', target: 'login' }],
  commit_sha: COMMIT,
};
let env;

before(async () => {
  env = await startEnvironment();
}, { timeout: 180_000 });
after(() => env?.stop());
beforeEach(() => env.reset());

const nodes = (...items) => ({ nodes: items });
const pullRequest = (number, overrides = {}) => ({
  __typename: 'PullRequest',
  number,
  title: `PR ${number}`,
  state: 'OPEN',
  url: `https://github.com/pallets/flask/pull/${number}`,
  updatedAt: '2026-01-02T00:00:00Z',
  author: { login: 'octocat' },
  repository: { nameWithOwner: 'pallets/flask' },
  ...overrides,
});
const mention = (source, willCloseTarget) => ({
  __typename: 'CrossReferencedEvent',
  willCloseTarget,
  source,
});

// GitHub GraphQL 대역. 질의에 든 항목으로 무엇을 묻는지 구분한다.
function mockGithub({ repository, issue, files = {}, communityFiles = null, errors } = {}) {
  const info = {
    databaseId: 596892,
    nameWithOwner: 'pallets/flask',
    description: 'A web framework',
    url: 'https://github.com/pallets/flask',
    isPrivate: false,
    isArchived: false,
    isDisabled: false,
    diskUsage: 10 * 1024,
    stargazerCount: 70000,
    licenseInfo: { spdxId: 'MIT' },
    hasPullRequestsEnabled: true,
    pullRequestCreationPolicy: 'ALL',
    ...repository,
  };
  const folder = (paths) => ({
    entries: paths.map((path) => ({ name: path.split('/').at(-1), path, type: 'blob' })),
  });
  const folders = (fullName, contents) => ({
    nameWithOwner: fullName,
    root: folder(Object.keys(contents).filter((path) => !path.includes('/'))),
    github: folder(Object.keys(contents).filter((path) => path.startsWith('.github/'))),
    docs: null,
  });
  const answer = ({ query, variables }) => {
    if (query.includes('issueOrPullRequest')) {
      return {
        repository: {
          ...info,
          issueOrPullRequest: {
            fullDatabaseId: String(1000 + variables.number),
            number: variables.number,
            title: `이슈 ${variables.number}`,
            body: '본문',
            state: 'OPEN',
            url: `https://github.com/pallets/flask/issues/${variables.number}`,
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-02T00:00:00Z',
            author: { login: 'reporter' },
            labels: nodes({ name: 'bug', color: 'd73a4a' }),
            assignees: nodes(),
            comments: nodes(),
            timelineItems: nodes(),
            ...issue,
          },
        },
      };
    }
    if (query.includes('community')) {
      return {
        repository: folders('pallets/flask', files),
        community: communityFiles && folders('pallets/.github', communityFiles),
      };
    }
    if (query.includes('file0')) {
      const contents = { ...files, ...communityFiles };
      return Object.fromEntries(
        Object.keys(variables)
          .filter((name) => name.startsWith('path'))
          .map((name) => [
            name.replace('path', 'file'),
            { object: { text: contents[variables[name].replace('HEAD:', '')] } },
          ])
      );
    }
    if (query.includes('languages')) {
      const languages = {
        totalSize: 1000,
        edges: [
          { size: 900, node: { name: 'Python' } },
          { size: 100, node: { name: 'HTML' } },
        ],
      };
      return { repository: { ...info, languages } };
    }
    return {
      search: {
        issueCount: 1,
        pageInfo: { hasNextPage: true, endCursor: 'next' },
        nodes: [
          {
            number: 3,
            title: '고를 이슈',
            createdAt: '2026-01-01T00:00:00Z',
            author: null,
            labels: nodes({ name: 'good first issue', color: '7057ff' }),
            comments: { totalCount: 2 },
          },
        ],
      },
    };
  };
  env.github.on('POST /graphql', ({ body }) => ({
    status: 200,
    body: errors ? { data: null, errors } : { data: answer(body) },
  }));
  env.github.on(COMPARE, { files: [] });
  env.flask.on(POLICY, { level: 'unspecified', summary: '', quote: null, path: null });
}

// 분석 서버가 이벤트를 차례로 보낸다. 함수는 그 자리에서 실행한다.
const streamFrom = (route, ...events) =>
  env.flask.on(route, () => ({
    status: 200,
    body: (async function* () {
      for (const event of events) {
        if (typeof event === 'function') await event();
        else yield event;
      }
    })(),
  }));

const STEP = { type: 'step', step: { type: 'search', target: 'login' } };
const finishWith = (result = {}) =>
  streamFrom(ANALYZE, STEP, { type: 'done', analysis: { ...RESULT, ...result } });

const openIssue = (user, path = ISSUE_PATH) => env.call('GET', path, { user });
const analyze = (user, issueId, body = {}) =>
  env.call('POST', `/issues/${issueId}/analysis`, { user, body });

// 이슈를 열고 번호를 돌려준다.
async function createIssue(user, options) {
  mockGithub(options);
  finishWith();
  return (await openIssue(user)).data.data.issueId;
}

async function createAnalyzedIssue(user) {
  const issueId = await createIssue(user);
  assert.equal((await analyze(user, issueId)).data.at(-1).type, 'done');
  return issueId;
}

async function usageOf(user, kind) {
  const [row] = await env.query(
    'SELECT COALESCE(SUM(used_count), 0) AS used FROM usage_counts WHERE github_user_id = ? AND kind = ?',
    [user.githubId, kind]
  );
  return Number(row.used);
}

const createOwner = () => env.createUser('owner', OWNER_GITHUB_ID);

describe('로그인', () => {
  const cookieOf = (response, name) =>
    response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${name}=`));

  function mockLogin() {
    env.github.on('POST /login/oauth/access_token', { access_token: 'user-token' });
    env.github.on('GET /user', { id: 2, login: 'octocat', email: null, avatar_url: 'a.png' });
  }

  test('state를 확인한 뒤 안전한 쿠키로 로그인한다', async () => {
    mockLogin();
    const started = await env.call('GET', '/auth/github/login');
    const url = new URL(started.headers.get('location'));
    const state = url.searchParams.get('state');
    assert.equal(url.searchParams.get('scope'), null);

    const response = await env.call('POST', '/auth/github/callback', {
      body: { code: 'code', state },
      cookies: { oauthState: state },
    });

    assert.equal(response.status, 200);
    assert.deepEqual(response.data.data.user, {
      username: 'octocat',
      avatarUrl: 'a.png',
      isOwner: false,
    });
    const account = await env.call('GET', '/account', {
      headers: { Authorization: `Bearer ${response.data.data.accessToken}` },
    });
    assert.equal(account.data.data.username, 'octocat');
    for (const name of ['githubAccessToken', 'refreshToken']) {
      assert.match(cookieOf(response, name), /HttpOnly; Secure; SameSite=Lax/);
    }
  });

  test('다른 사람이 시작한 로그인은 거부한다', async () => {
    mockLogin();
    for (const cookies of [{}, { oauthState: 'other' }]) {
      const response = await env.call('POST', '/auth/github/callback', {
        body: { code: 'code', state: 'attacker' },
        cookies,
      });
      assert.equal(response.data.errorType, 'INVALID_OAUTH_STATE');
    }
    assert.equal(env.github.requests.length, 0);
  });

  test('로그인 쿠키로 토큰을 갱신하고 로그아웃하면 쓸 수 없다', async () => {
    mockLogin();
    const login = await env.call('POST', '/auth/github/callback', {
      body: { code: 'code', state: 's' },
      cookies: { oauthState: 's' },
    });
    const refreshToken = cookieOf(login, 'refreshToken').split(/[=;]/)[1];
    const refresh = () =>
      env.call('POST', '/auth/token/refresh', { cookies: { refreshToken } });

    const [stored] = await env.query('SELECT refresh_token FROM users');
    assert.notEqual(stored.refresh_token, refreshToken);
    assert.equal((await refresh()).status, 200);

    // access token이 만료된 상태에서도 로그아웃할 수 있다.
    const logout = await env.call('POST', '/auth/logout', { cookies: { refreshToken } });
    assert.equal(logout.status, 204);
    assert.equal((await refresh()).data.errorType, 'SESSION_EXPIRED');
  });

  test('주소에 넣은 토큰으로는 로그인할 수 없다', async () => {
    const user = await env.createUser();
    const response = await env.call('GET', `/account?token=${user.token}`);
    assert.equal(response.status, 401);
  });

  test('계정을 삭제하면 기록을 지우지만 다시 가입해도 한도는 그대로다', async () => {
    const user = await env.createUser();
    const issueId = await createAnalyzedIssue(user);
    await env.query("UPDATE usage_counts SET used_count = 2 WHERE kind = 'issue_analysis'");
    env.github.on('DELETE /applications/client-id/grant', { status: 204 });

    assert.equal((await env.call('DELETE', '/account', { user })).status, 204);
    for (const table of ['users', 'user_recent_issues']) {
      assert.equal((await env.query(`SELECT * FROM ${table}`)).length, 0, table);
    }
    assert.equal((await env.call('GET', '/account', { user })).status, 401);

    await env.query('DELETE FROM analyses');
    const rejoined = await env.createUser('octocat', user.githubId);
    const response = await analyze(rejoined, issueId);
    assert.equal(response.data.errorType, 'USAGE_LIMIT_EXCEEDED');

    // 운영자가 초기화하면 다시 쓸 수 있다.
    const { default: usageCountModel } = await import('../models/usageCountModel.js');
    await usageCountModel.reset(user.githubId);
    assert.equal((await analyze(rejoined, issueId)).data.at(-1).type, 'done');
  });
});

describe('이슈 열기', () => {
  test('GitHub에서 읽은 이슈와 댓글, 기여 조건을 함께 돌려준다', async () => {
    const user = await env.createUser();
    const comment = { authorAssociation: 'NONE', createdAt: '2026-01-03T00:00:00Z', isMinimized: false };
    mockGithub({
      issue: {
        author: null,
        comments: nodes(
          { ...comment, fullDatabaseId: '1', author: null, body: '댓글' },
          { ...comment, fullDatabaseId: '2', author: { login: 'm' }, body: '방향', authorAssociation: 'MEMBER' },
          { ...comment, fullDatabaseId: '3', author: { login: 's' }, body: '광고', isMinimized: true }
        ),
        timelineItems: nodes(
          mention(pullRequest(7), true),
          mention(pullRequest(7), false),
          // 다른 저장소에 올린 연습용 PR과 이슈끼리의 언급은 관계없다.
          mention(pullRequest(1, { repository: { nameWithOwner: 'someone/flask' } }), true),
          mention({ __typename: 'Issue' }, false)
        ),
      },
    });

    const { status, data } = await openIssue(user);

    assert.equal(status, 200);
    const issue = data.data;
    assert.deepEqual([issue.title, issue.author, issue.repoFullName], ['이슈 1', null, 'pallets/flask']);
    assert.deepEqual(issue.labels, [{ name: 'bug', color: '#d73a4a' }]);
    assert.deepEqual(
      issue.comments.map((item) => [item.author, item.body, item.isMaintainer]),
      [[null, '댓글', false], ['m', '방향', true]]
    );
    assert.equal(issue.contribution.level, 'caution');
    const pulls = issue.contribution.checks.find((check) => check.kind === 'pullRequests');
    assert.deepEqual(pulls.links, [
      { label: '#7 PR 7', url: 'https://github.com/pallets/flask/pull/7' },
    ]);
    assert.deepEqual([issue.analysis, issue.isAnalyzing, issue.analysisBlock], [null, false, null]);
  });

  test('AI 사용 규칙은 조직 문서까지 찾고 같은 문서는 다시 묻지 않는다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    mockGithub({
      files: { 'README.md': '소개', '.github/PULL_REQUEST_TEMPLATE.md': '양식' },
      communityFiles: { 'CONTRIBUTING.md': 'AI-generated PRs are closed.' },
    });
    const path = 'pallets/.github/CONTRIBUTING.md';
    env.flask.on(POLICY, { level: 'prohibited', summary: '금지', quote: 'AI-generated PRs', path });

    await openIssue(user);
    const { data } = await openIssue(other, '/repositories/pallets/flask/issues/2');

    assert.equal(env.flask.count(POLICY), 1);
    const [{ body }] = env.flask.requests;
    assert.deepEqual(body.documents, [
      { path: 'pallets/flask/.github/PULL_REQUEST_TEMPLATE.md', content: '양식' },
      { path, content: 'AI-generated PRs are closed.' },
    ]);
    const policy = data.data.contribution.checks.find((check) => check.kind === 'aiPolicy');
    assert.equal(policy.level, 'caution');
    assert.equal(policy.quote, 'AI-generated PRs');
    assert.deepEqual(policy.links, [
      { label: path, url: 'https://github.com/pallets/.github/blob/HEAD/CONTRIBUTING.md' },
    ]);
  });

  test('규칙을 확인하지 못해도 이슈를 보여 주고 다음에 다시 확인한다', async () => {
    const user = await env.createUser();
    mockGithub({ files: { 'CONTRIBUTING.md': 'AI' } });
    env.flask.on(POLICY, { status: 502, body: { error_code: 'GENERATION_FAILED' } });
    const policyOf = async () =>
      (await openIssue(user)).data.data.contribution.checks.find((item) => item.kind === 'aiPolicy');

    assert.match((await policyOf()).message, /확인하지 못했습니다/);
    assert.equal(await usageOf(user, 'policy_check'), 0);

    // 서비스 전체의 하루 한도를 넘으면 AI를 부르지 않는다.
    await env.query("INSERT INTO usage_counts VALUES (9, 'policy_check', UTC_DATE(), 2)");
    env.flask.requests.length = 0;
    assert.match((await policyOf()).message, /확인하지 못했습니다/);
    assert.equal(env.flask.requests.length, 0);
  });

  test('열어 본 이슈를 기록하고 고정한 이슈를 맨 위에 둔다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    mockGithub();
    const ids = [];
    for (const number of [1, 2]) {
      const { data } = await openIssue(user, `/repositories/pallets/flask/issues/${number}`);
      ids.push(data.data.issueId);
    }
    const recent = async (who) =>
      (await env.call('GET', '/issues/recent', { user: who })).data.data;
    const pin = (issueId, isPinned) =>
      env.call('PATCH', `/issues/${issueId}/pin`, { user, body: { isPinned } });

    await env.query(
      'UPDATE user_recent_issues SET viewed_at = NOW() - INTERVAL 1 HOUR WHERE issue_id = ?',
      [ids[0]]
    );
    assert.deepEqual((await recent(user)).map((issue) => issue.issueId), [ids[1], ids[0]]);
    assert.deepEqual(await recent(other), []);

    assert.equal((await pin(ids[0], true)).status, 204);
    assert.deepEqual(
      (await recent(user)).map((issue) => [issue.issueId, issue.isPinned]),
      [[ids[0], true], [ids[1], false]]
    );
    assert.equal((await openIssue(user)).data.data.isPinned, true);
    assert.equal((await pin(999999, true)).status, 404);
  });

  test('열 수 없는 이유를 구분해 알린다', async () => {
    const user = await env.createUser();
    const errorOf = async (options, path) => {
      mockGithub(options);
      return (await openIssue(user, path)).data.errorType;
    };

    const fail = (type) => ({ errors: [{ type, message: '내부 문구' }] });
    assert.equal(await errorOf(fail('FORBIDDEN')), 'REPOSITORY_ACCESS_DENIED');
    assert.equal(await errorOf(fail('RATE_LIMITED')), 'GITHUB_RATE_LIMIT_EXCEEDED');
    assert.equal(await errorOf(fail(undefined)), 'GITHUB_UNAVAILABLE');
    assert.equal(await errorOf({}, '/repositories/-a/b/issues/1'), 'INVALID_REPOSITORY');
    // PR 번호는 이슈가 아니다.
    env.github.on('POST /graphql', {
      status: 200,
      body: { data: { repository: { nameWithOwner: 'pallets/flask', issueOrPullRequest: {} } } },
    });
    assert.equal((await openIssue(user)).data.errorType, 'GITHUB_NOT_FOUND');
    env.github.on('POST /graphql', { status: 401 });
    assert.equal((await openIssue(user)).data.errorType, 'GITHUB_AUTH_REQUIRED');

    env.github.requests.length = 0;
    const response = await env.call('GET', ISSUE_PATH, {
      headers: { Authorization: `Bearer ${user.token}` },
    });
    assert.equal(response.data.errorType, 'GITHUB_AUTH_REQUIRED');
    assert.equal(env.github.requests.length, 0);
  });
});

test('저장소에서 고를 수 있는 이슈를 보여 준다', async () => {
  const user = await env.createUser();
  mockGithub({ repository: { pullRequestCreationPolicy: 'COLLABORATORS_ONLY' } });

  const { data } = await env.call('GET', '/repositories/pallets/flask', { user });
  assert.equal(data.data.license.name, 'MIT License');
  assert.deepEqual(
    data.data.checks.map(({ kind, level }) => [kind, level]),
    [['submission', 'caution'], ['aiPolicy', 'ok']]
  );
  assert.deepEqual(
    data.data.languages.map((item) => [item.name, item.percentage]),
    [['Python', 90], ['HTML', 10]]
  );

  const path = '/repositories/pallets/flask/issues?beginner=true&cursor=abc';
  const issues = (await env.call('GET', path, { user })).data.data;
  assert.equal(issues.nextCursor, 'next');
  assert.deepEqual(issues.issues[0], {
    number: 3,
    title: '고를 이슈',
    author: null,
    labels: [{ name: 'good first issue', color: '#7057ff' }],
    commentCount: 2,
    createdAt: '2026-01-01T00:00:00Z',
  });
  const { variables } = env.github.requests.at(-1).body;
  assert.match(variables.search, /repo:pallets\/flask is:issue is:open no:assignee -linked:pr/);
  assert.match(variables.search, /label:"good first issue"/);
  assert.equal(variables.cursor, 'abc');
});

describe('이슈 분석', () => {
  test('과정을 그대로 전하고 저장한 결과를 다시 쓴다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const comments = nodes({
      fullDatabaseId: '1',
      author: null,
      authorAssociation: 'OWNER',
      body: '방향',
      createdAt: '2026-01-03T00:00:00Z',
      isMinimized: false,
    });
    const issueId = await createIssue(user, { issue: { comments } });

    const { data, headers } = await analyze(user, issueId);
    assert.deepEqual(data[0], STEP);
    assert.equal(data.length, 2);
    assert.equal(headers.get('x-accel-buffering'), 'no');
    const { analysis } = data[1];
    assert.deepEqual([analysis.cause, analysis.changeStatus, analysis.commitSha], ['원인', 'applied', COMMIT]);
    assert.equal(analysis.snippets[0].startLine, 3);
    assert.equal(analysis.contribution.level, 'ok');

    const sent = env.flask.requests.at(-1);
    assert.equal(sent.headers['x-internal-token'], INTERNAL_TOKEN);
    assert.deepEqual(sent.body, {
      issue: {
        title: '이슈 1',
        body: '본문',
        comments: [{ author: null, body: '방향', is_maintainer: true }],
      },
      allow_changes: true,
    });

    // 다른 사용자도 저장된 결과를 횟수를 쓰지 않고 본다.
    assert.deepEqual((await analyze(other, issueId)).data, [{ type: 'done', analysis }]);
    assert.equal(env.flask.count(ANALYZE), 1);
    assert.deepEqual(
      [await usageOf(user, 'issue_analysis'), await usageOf(other, 'issue_analysis')],
      [1, 0]
    );
    const opened = (await openIssue(other)).data.data;
    assert.deepEqual(opened.analysis, { ...analysis, staleReasons: [] });
  });

  test('분석하는 중에 연 화면도 처음부터 함께 보고 한 번만 센다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const issueId = await createIssue(user);
    let finish;
    const waiting = new Promise((resolve) => (finish = resolve));
    streamFrom(ANALYZE, STEP, () => waiting, { type: 'done', analysis: RESULT });

    const first = analyze(user, issueId);
    await waitFor(() => env.flask.count(ANALYZE) === 1);
    assert.equal((await openIssue(other)).data.data.isAnalyzing, true);
    const second = analyze(other, issueId);
    await waitFor(() => env.github.requests.length > 0);
    finish();

    const results = await Promise.all([first, second]);
    assert.deepEqual(results[0].data, results[1].data);
    assert.deepEqual(results[1].data[0], STEP);
    assert.equal(env.flask.count(ANALYZE), 1);
    assert.equal(await usageOf(other, 'issue_analysis'), 0);
    assert.equal((await openIssue(other)).data.data.isAnalyzing, false);
  });

  test('동시에 두 번 시작해도 한 번만 분석한다', async () => {
    const user = await env.createUser();
    const issueId = await createIssue(user);

    const results = await Promise.all([analyze(user, issueId), analyze(user, issueId)]);

    assert.ok(results.every((item) => item.data.at(-1).type === 'done'));
    assert.equal(env.flask.count(ANALYZE), 1);
    assert.equal(await usageOf(user, 'issue_analysis'), 1);
  });

  test('화면을 닫아도 끝까지 분석해 저장한다', async () => {
    const user = await env.createUser();
    const issueId = await createIssue(user);
    let finish;
    const waiting = new Promise((resolve) => (finish = resolve));
    streamFrom(ANALYZE, STEP, () => waiting, { type: 'done', analysis: RESULT });

    const controller = new AbortController();
    const response = await fetch(`${env.url}/issues/${issueId}/analysis`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user.token}`, Cookie: 'githubAccessToken=t' },
      signal: controller.signal,
    });
    const { value } = await response.body.getReader().read();
    assert.deepEqual(JSON.parse(Buffer.from(value)), STEP);
    controller.abort();

    // 서버를 끌 때도 끝나기를 기다린다.
    const { default: analysisService } = await import('../services/analysisService.js');
    const stopping = analysisService.waitForRunning();
    finish();
    await stopping;
    assert.equal((await env.query('SELECT * FROM analyses')).length, 1);
  });

  test('실패하면 저장하거나 세지 않고 다시 시도할 수 있다', async () => {
    const user = await env.createUser();
    const issueId = await createIssue(user);
    const failure = (error_code) => ({ type: 'error', error_code, message: '분석 서버 문구' });

    for (const [events, errorType, isExplained] of [
      [[STEP, failure('GENERATION_FAILED')], 'GENERATION_FAILED', false],
      [[STEP, failure('REPOSITORY_SIZE_EXCEEDED')], 'REPOSITORY_SIZE_EXCEEDED', true],
      [[STEP], 'AI_SERVER_UNAVAILABLE', false],
    ]) {
      streamFrom(ANALYZE, ...events);
      const last = (await analyze(user, issueId)).data.at(-1);
      assert.deepEqual([last.type, last.errorType], ['error', errorType]);
      assert.equal(last.message === '분석 서버 문구', isExplained);
    }
    // 아무것도 보내지 않고 실패하면 상태 코드로 알린다.
    streamFrom(ANALYZE, failure('GENERATION_FAILED'));
    assert.equal((await analyze(user, issueId)).status, 502);
    assert.equal((await env.query('SELECT * FROM analyses')).length, 0);
    assert.equal(await usageOf(user, 'issue_analysis'), 0);

    finishWith();
    assert.equal((await analyze(user, issueId)).data.at(-1).type, 'done');
  });

  test('AI로 만든 코드를 받지 않는 프로젝트면 수정안을 만들지 않게 한다', async () => {
    const user = await env.createUser();
    const issueId = await createIssue(user, { files: { 'CONTRIBUTING.md': 'No AI.' } });
    const policy = { level: 'prohibited', summary: '금지', quote: 'No AI.', path: null };
    await env.query('DELETE FROM contribution_policies');
    env.flask.on(POLICY, policy);
    finishWith({ changes: [], change_status: 'not_allowed' });

    const { analysis } = (await analyze(user, issueId)).data.at(-1);
    assert.equal(env.flask.requests.at(-1).body.allow_changes, false);
    assert.equal(analysis.contribution.level, 'caution');

    streamFrom(CHAT, { type: 'done', answer: '답변', sources: [] });
    await env.call('POST', `/issues/${issueId}/chat`, { user, body: { question: '질문' } });
    assert.equal(env.flask.requests.at(-1).body.allow_changes, false);

    // 규칙을 모르면 비용을 쓰지 않는다.
    await env.query('DELETE FROM contribution_policies');
    await env.query('DELETE FROM analyses');
    env.flask.on(POLICY, { status: 502, body: {} });
    assert.equal((await analyze(user, issueId)).data.errorType, 'POLICY_UNAVAILABLE');
    assert.equal(env.flask.count(ANALYZE), 1);
  });

  test('분석할 수 없는 이슈는 미리 알리고 시작하지 않는다', async () => {
    const [user, owner] = [await env.createUser(), await createOwner()];
    for (const [options, errorType] of [
      [{ repository: { isPrivate: true } }, 'REPOSITORY_ACCESS_DENIED'],
      [{ repository: { isArchived: true } }, 'REPOSITORY_ARCHIVED'],
      [{ issue: { state: 'CLOSED' } }, 'ISSUE_CLOSED'],
      [{ repository: { diskUsage: 200 * 1024 } }, 'REPOSITORY_SIZE_EXCEEDED'],
    ]) {
      const issueId = await createIssue(user, options);
      const { analysisBlock } = (await openIssue(user)).data.data;
      const { data } = await analyze(user, issueId);
      assert.equal(data.errorType, errorType);
      assert.equal(data.message, analysisBlock);
    }
    assert.equal(env.flask.count(ANALYZE), 0);

    // 큰 저장소와 횟수 제한은 운영자에게 적용하지 않는다.
    const issueId = await createIssue(owner, { repository: { diskUsage: 200 * 1024 } });
    assert.equal((await analyze(owner, issueId)).data.at(-1).type, 'done');
    assert.equal(await usageOf(owner, 'issue_analysis'), 0);
    const [visitor, { usage, maxRepositoryMb }] = await Promise.all(
      [user, owner].map(async (who) => (await env.call('GET', '/account', { user: who })).data.data)
    );
    assert.deepEqual([visitor.maxRepositoryMb, maxRepositoryMb], [100, null]);
    assert.deepEqual(usage.map((item) => [item.kind, item.limit]), [
      ['issue_analysis', null],
      ['chat_message', null],
    ]);
    assert.equal((await analyze(user, 999999)).status, 404);
  });

  test('이슈나 관련 코드가 바뀐 뒤에만 다시 분석한다', async () => {
    const [user, owner] = [await env.createUser(), await createOwner()];
    const issueId = await createAnalyzedIssue(user);
    const redo = (who) => analyze(who, issueId, { isRedo: true });
    const staleReasons = async () => (await openIssue(user)).data.data.analysis.staleReasons;

    assert.deepEqual(await staleReasons(), []);
    assert.equal((await redo(user)).data.errorType, 'ANALYSIS_UP_TO_DATE');
    // 변경을 확인하지 못해도 저장된 분석은 볼 수 있다.
    env.github.on(COMPARE, { status: 404 });
    assert.deepEqual(await staleReasons(), []);

    env.github.on(COMPARE, { files: [{ filename: 'docs/a.md' }] });
    assert.deepEqual(await staleReasons(), []);
    env.github.on(COMPARE, { files: [{ filename: 'src/new.py', previous_filename: 'src/a.py' }] });
    assert.deepEqual(await staleReasons(), ['code']);
    finishWith({ summary: '새 요약' });
    assert.equal((await redo(user)).data.at(-1).analysis.summary, '새 요약');

    mockGithub({ issue: { updatedAt: '2026-02-01T00:00:00Z' } });
    assert.deepEqual(await staleReasons(), ['issue']);

    // 공개한 예시는 다른 사람이 바꿀 수 없다.
    await env.call('PATCH', `/admin/examples/${issueId}`, { user: owner, body: { isExample: true } });
    assert.equal((await redo(user)).status, 403);
    const { analysis } = (await redo(owner)).data.at(-1);
    assert.equal(analysis.isExample, true);
    assert.deepEqual(await staleReasons(), []);
  });
});

test('운영자가 공개한 분석만 로그인하지 않고 볼 수 있다', async () => {
  const owner = await createOwner();
  const issueId = await createIssue(owner);
  const publish = (isExample, user = owner) =>
    env.call('PATCH', `/admin/examples/${issueId}`, { user, body: { isExample } });
  const examples = async () => (await env.call('GET', '/examples')).data.data;
  const detail = () => env.call('GET', `/examples/${issueId}`);

  assert.equal((await publish(true)).data.errorType, 'ANALYSIS_NOT_FOUND');
  await analyze(owner, issueId);
  assert.deepEqual(await examples(), []);
  assert.equal((await detail()).status, 404);
  assert.equal((await publish(true, await env.createUser())).status, 403);

  assert.equal((await publish(true)).status, 204);
  // 이미 공개한 이슈를 다시 공개해도 된다.
  assert.equal((await publish(true)).status, 204);
  assert.deepEqual(
    (await examples()).map(({ issueId: id, summary }) => [id, summary]),
    [[issueId, '요약']]
  );
  const { data } = await detail();
  assert.equal(data.data.title, '이슈 1');
  assert.equal(data.data.analysis.contribution.level, 'ok');
  assert.equal('comments' in data.data, false);

  await publish(false);
  assert.deepEqual(await examples(), []);
  assert.equal((await detail()).status, 404);
});

describe('질문', () => {
  const DONE = { type: 'done', answer: '답변', sources: [] };
  const ask = (user, issueId, content = '질문') =>
    env.call('POST', `/issues/${issueId}/chat`, { user, body: { question: content } });
  const messages = async (user, issueId) =>
    (await env.call('GET', `/issues/${issueId}/chat`, { user })).data.data;

  test('분석한 커밋과 결과, 이전 대화를 함께 보낸다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const issueId = await createAnalyzedIssue(user);
    const sources = [{ path: 'src/a.py', startLine: 1, endLine: 2, githubUrl: 'u' }];
    const progress = [
      { type: 'step', step: { type: 'read', target: 'src/a.py' } },
      { type: 'text', text: '답변' },
    ];
    streamFrom(CHAT, ...progress, {
      ...DONE,
      sources: [{ path: 'src/a.py', start_line: 1, end_line: 2, github_url: 'u' }],
    });

    await ask(user, issueId, '첫 질문');
    const { data } = await ask(user, issueId, '둘째 질문');
    assert.deepEqual(data, [...progress, { ...DONE, sources }]);

    const sent = env.flask.requests.at(-1).body;
    assert.deepEqual(
      [sent.commit_sha, sent.issue, sent.analysis.cause, sent.allow_changes],
      [COMMIT, { title: '이슈 1', body: '본문' }, '원인', true]
    );
    assert.deepEqual(
      sent.messages.map((message) => message.content),
      ['첫 질문', '답변', '둘째 질문']
    );
    const saved = await messages(user, issueId);
    assert.equal(saved.length, 4);
    assert.deepEqual(saved[1].sources, sources);
    assert.deepEqual(await messages(other, issueId), []);

    await env.call('DELETE', `/issues/${issueId}/chat`, { user });
    assert.deepEqual(await messages(user, issueId), []);
  });

  test('답변에 실패한 질문은 저장하거나 세지 않는다', async () => {
    const user = await env.createUser();
    const issueId = await createIssue(user);
    assert.equal((await ask(user, issueId)).data.errorType, 'ANALYSIS_REQUIRED');
    await analyze(user, issueId);

    const text = { type: 'text', text: '답' };
    const disconnect = async () => {
      // 앞에서 보낸 글이 도착한 뒤에 끊는다.
      await new Promise((resolve) => setTimeout(resolve, 50));
      throw new Error('연결 끊김');
    };
    const failure = { type: 'error', error_code: 'GENERATION_FAILED', message: '내부 문구' };
    for (const [events, errorType] of [
      [[text, failure], 'GENERATION_FAILED'],
      [[text, disconnect], 'AI_SERVER_UNAVAILABLE'],
    ]) {
      streamFrom(CHAT, ...events);
      const last = (await ask(user, issueId)).data.at(-1);
      assert.deepEqual([last.type, last.errorType], ['error', errorType]);
      assert.notEqual(last.message, '내부 문구');
    }
    assert.deepEqual(await messages(user, issueId), []);
    assert.equal(await usageOf(user, 'chat_message'), 0);
  });

  test('사용자별 한도와 서비스 전체 한도를 지킨다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const issueId = await createAnalyzedIssue(user);
    streamFrom(CHAT, DONE);

    // 동시에 보내도 2번까지만 허용한다.
    const statuses = (
      await Promise.all([1, 2, 3, 4].map(() => ask(user, issueId)))
    ).map((item) => item.status);
    assert.deepEqual(statuses.sort(), [200, 200, 429, 429]);

    assert.equal((await ask(other, issueId)).status, 200);
    assert.match((await ask(other, issueId)).data.message, /서비스 전체/);
    assert.equal((await ask(await createOwner(), issueId)).status, 200);

    const account = await env.call('GET', '/account', { user });
    const usage = account.data.data.usage.find((item) => item.kind === 'chat_message');
    assert.deepEqual([usage.used, usage.limit], [2, 2]);
  });
});

test('AI 사용량은 운영자만 볼 수 있다', async () => {
  const [user, owner] = [await env.createUser(), await createOwner()];
  env.flask.on('GET /usage', { total: { cost_usd: 0.01 }, by_feature: [], recent_tasks: [] });
  const usage = (options, days = 7) => env.call('GET', `/admin/ai-usage?days=${days}`, options);

  assert.equal((await usage({})).status, 401);
  assert.equal((await usage({ user })).data.errorType, 'FORBIDDEN');
  assert.equal(env.flask.requests.length, 0);

  const { data } = await usage({ user: owner });
  assert.deepEqual(data.data, { total: { costUsd: 0.01 }, byFeature: [], recentTasks: [] });
  for (const days of [0, 366, 'x', 1.5]) {
    assert.equal((await usage({ user: owner }, days)).status, 400);
  }
});

test('예상하지 못한 오류의 내용은 응답에 넣지 않는다', async () => {
  const user = await env.createUser();
  mockGithub();
  await env.query('RENAME TABLE licenses TO licenses_hidden');
  try {
    const response = await env.call('GET', '/repositories/pallets/flask', { user });
    assert.equal(response.status, 500);
    assert.equal(response.data.errorType, 'INTERNAL_ERROR');
    assert.doesNotMatch(JSON.stringify(response.data), /licenses/);
  } finally {
    await env.query('RENAME TABLE licenses_hidden TO licenses');
  }
});

test('예전 구조에 저장한 분석 결과를 새 테이블로 옮긴다', async () => {
  const { setupDatabase } = await import('../database/setup.js');
  const { readFile } = await import('node:fs/promises');
  const initial = new URL('../database/migrations/001_initial.sql', import.meta.url);
  const admin = env.admin;
  await admin.query('CREATE DATABASE aissue_migration; USE aissue_migration');
  try {
    // 구조 변경 기록이 없는, 처음 배포한 상태를 만든다.
    await admin.query(await readFile(initial, 'utf8'));
    await admin.query(`
      INSERT INTO repositories (repo_id, github_repo_id, full_name, html_url)
        VALUES (1, 1, 'a/b', 'u');
      INSERT INTO issues (issue_id, repo_id, github_issue_id, github_issue_number, title, html_url,
          summary_gpt, solution_suggestion_gpt, analyzed_at, analyzed_commit_sha,
          created_at_github, updated_at_github)
        VALUES (1, 1, 1, 1, '분석함', 'u', '요약', '해결', '2026-12-28', '${COMMIT}', NOW(), NOW()),
               (2, 1, 2, 2, '분석 안 함', 'u', NULL, NULL, NULL, NULL, NOW(), NOW());
      INSERT INTO recommended_code_snippets
          (issue_id, type, file_path, github_url, start_line, end_line, code_snippet, explanation_gpt)
        VALUES (1, 'file', 'b.py', 'fb', NULL, NULL, NULL, NULL),
               (1, 'file', 'a.py', 'fa', NULL, NULL, NULL, NULL),
               (1, 'snippet', 'b.py', 'sb', 3, 9, 'x = "1"', '설명');`);

    assert.equal((await setupDatabase(admin)).length, 3);
    assert.deepEqual(await setupDatabase(admin), []);

    const [analyses] = await admin.query('SELECT * FROM analyses');
    assert.equal(analyses.length, 1);
    assert.equal(analyses[0].commit_sha, COMMIT);
    assert.deepEqual(analyses[0].result_json, {
      summary: '요약',
      discussion: '',
      cause: '',
      approach: '해결',
      verification: '',
      files: [
        { path: 'b.py', githubUrl: 'fb' },
        { path: 'a.py', githubUrl: 'fa' },
      ],
      tests: [],
      snippets: [
        {
          path: 'b.py',
          githubUrl: 'sb',
          startLine: 3,
          endLine: 9,
          code: 'x = "1"',
          explanation: '설명',
        },
      ],
      changes: [],
      changeStatus: 'none',
      steps: [],
    });
  } finally {
    await admin.query('DROP DATABASE aissue_migration; USE aissue_test');
  }
});
