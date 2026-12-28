import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  INTERNAL_TOKEN,
  OWNER_GITHUB_ID,
  startEnvironment,
  waitFor,
} from './environment.js';

const REPO_URL = 'https://github.com/pallets/flask';
const COMMIT = 'a'.repeat(40);
let env;

before(async () => {
  env = await startEnvironment();
}, { timeout: 180_000 });
after(() => env?.stop());
beforeEach(() => env.reset());

function githubRepository(overrides = {}) {
  return {
    id: 596892,
    full_name: 'pallets/flask',
    description: 'A web framework',
    html_url: REPO_URL,
    default_branch: 'main',
    license: { spdx_id: 'MIT' },
    stargazers_count: 70000,
    forks_count: 16000,
    open_issues_count: 3,
    size: 10 * 1024,
    private: false,
    archived: false,
    disabled: false,
    ...overrides,
  };
}

function githubIssue(number, overrides = {}) {
  return {
    id: 1000 + number,
    number,
    title: `이슈 ${number}`,
    body: '본문',
    user: { login: 'reporter' },
    state: 'open',
    labels: [{ name: 'bug', color: 'd73a4a' }],
    html_url: `${REPO_URL}/issues/${number}`,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-02T00:00:00Z',
    ...overrides,
  };
}

function mockRepository({ issues = [githubIssue(1)], repository } = {}) {
  const { github, flask } = env;
  github.on('GET /repos/pallets/flask', githubRepository(repository));
  github.on('GET /repos/pallets/flask/languages', { Python: 900, HTML: 100 });
  github.on('GET /repos/pallets/flask/issues', { status: 200, body: issues });
  github.on('GET /repos/pallets/flask/readme', { path: 'README.md' });
  github.on('GET /repos/pallets/flask/license', { path: 'LICENSE.txt' });
  flask.on('POST /repository/index', { status: 202, body: { data: { status: 'queued' } } });
  flask.on('POST /repository/summarize-readme', { data: { summary: '요약' } });
  flask.on('POST /repository/translate', { data: { translated_text: '웹 프레임워크' } });
}

function sendCallback(body, token = INTERNAL_TOKEN) {
  return env.call('POST', '/internal/analysis-complete', {
    body: {
      repo_name: 'pallets/flask',
      status: 'completed',
      commit_sha: COMMIT,
      user_ids: [],
      ...body,
    },
    headers: { 'X-Internal-Token': token },
  });
}

const analyze = (user, repoUrl = REPO_URL) =>
  env.call('POST', '/repositories/analyze', { user, body: { repoUrl } });

async function usageOf(user, kind = 'repository_analysis') {
  const [row] = await env.query(
    'SELECT COALESCE(SUM(used_count), 0) AS used FROM usage_counts WHERE github_user_id = ? AND kind = ?',
    [user.githubId, kind]
  );
  return Number(row.used);
}

const createOwner = () => env.createUser('owner', OWNER_GITHUB_ID);

// 분석을 끝낸 저장소를 만들고 번호를 돌려준다.
async function createAnalyzedRepository(user, options) {
  mockRepository(options);
  const { data } = await analyze(user);
  const { repoId } = data.data;
  await waitFor(async () => {
    const [row] = await env.query('SELECT * FROM repositories WHERE repo_id = ?', [repoId]);
    return row.readme_filename && row.issue_total_count;
  });
  await sendCallback({ user_ids: [user.userId] });
  return repoId;
}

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
    assert.deepEqual(response.data.user, {
      username: 'octocat',
      avatarUrl: 'a.png',
      isOwner: false,
    });
    const account = await env.call('GET', '/account', {
      headers: { Authorization: `Bearer ${response.data.accessToken}` },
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
    assert.equal(logout.status, 200);
    assert.equal((await refresh()).data.errorType, 'SESSION_EXPIRED');
  });

  test('주소에 넣은 토큰으로는 로그인할 수 없다', async () => {
    const user = await env.createUser();
    const response = await env.call('GET', `/account?token=${user.token}`);
    assert.equal(response.status, 401);
  });

  test('계정을 삭제하면 기록을 지우지만 다시 가입해도 한도는 그대로다', async () => {
    const user = await env.createUser();
    await createAnalyzedRepository(user);
    env.github.on('DELETE /applications/client-id/grant', { status: 204 });

    assert.equal((await env.call('DELETE', '/auth/delete', { user })).status, 200);
    for (const table of ['users', 'user_tracked_repositories']) {
      assert.equal((await env.query(`SELECT * FROM ${table}`)).length, 0, table);
    }
    assert.equal((await env.call('GET', '/account', { user })).status, 401);

    await env.query('UPDATE repositories SET last_analyzed_at = NULL');
    const rejoined = await env.createUser('octocat', user.githubId);
    assert.equal((await analyze(rejoined)).data.errorType, 'USAGE_LIMIT_EXCEEDED');
  });
});

describe('저장소 분석', () => {
  test('요청부터 완료 콜백까지 저장소 정보를 채운다', async () => {
    const user = await env.createUser();
    mockRepository({
      issues: [githubIssue(1), githubIssue(2, { user: null }), githubIssue(3, { pull_request: {} })],
    });

    const started = await analyze(user);
    assert.equal(started.status, 202);
    assert.equal(started.data.data.status, 'analyzing');
    const { repoId } = started.data.data;

    const indexing = await waitFor(() =>
      env.flask.requests.find((item) => item.path === '/repository/index')
    );
    assert.equal(indexing.headers['x-internal-token'], INTERNAL_TOKEN);
    assert.deepEqual(indexing.body, {
      repo_url: REPO_URL,
      user_id: user.userId,
      max_source_mb: 1,
    });

    await waitFor(async () => {
      const [row] = await env.query('SELECT * FROM repositories');
      return row.readme_filename && row.issue_total_count;
    });
    // 거부될 수 있는 저장소에 비용을 쓰지 않게 요약과 번역은 분석이 끝난 뒤에 한다.
    assert.equal(env.flask.requests.length, 1);
    assert.equal((await sendCallback({ user_ids: [user.userId] })).data.applied, true);

    const { data } = await env.call('GET', `/repositories/${repoId}/details`, { user });
    assert.equal(data.data.analysisStatus, 'completed');
    assert.equal(data.data.analyzedCommitSha, COMMIT);
    assert.equal(data.data.readmeSummaryGpt, '요약');
    assert.equal(data.data.description, '웹 프레임워크');
    assert.equal(data.data.license.name, 'MIT License');
    assert.equal(data.data.licenseFilename, 'LICENSE.txt');
    assert.deepEqual([data.data.issueTotalCount, data.data.prTotalCount], [2, 1]);
    assert.deepEqual(
      data.data.languages.map((item) => [item.languageName, item.percentage]),
      [['Python', 90], ['HTML', 10]]
    );

    const tracked = await env.call('GET', '/repositories/tracked', { user });
    assert.equal(tracked.data.repositories[0].primaryLanguage, 'Python');
  });

  test('콜백은 토큰이 있어야 하고 두 번 와도 한 번만 반영한다', async () => {
    const user = await env.createUser();
    mockRepository();
    await analyze(user);

    assert.equal((await sendCallback({}, 'wrong')).status, 401);
    assert.equal((await sendCallback({ status: 'hacked' })).status, 400);
    assert.equal((await sendCallback()).data.applied, true);
    assert.equal((await sendCallback({ status: 'failed' })).data.applied, false);
    const [row] = await env.query('SELECT analysis_status FROM repositories');
    assert.equal(row.analysis_status, 'completed');
  });

  test('실패하면 원인을 알려 주고 사용량을 돌려준다', async () => {
    const user = await env.createUser();
    mockRepository();
    const { data } = await analyze(user);
    assert.equal(await usageOf(user), 1);

    await sendCallback({
      status: 'failed',
      error_code: 'REPOSITORY_SIZE_EXCEEDED',
      error_message: '너무 큽니다.',
    });

    const status = await env.call('GET', `/repositories/${data.data.repoId}/status`, { user });
    assert.equal(status.data.data.status, 'failed');
    assert.equal(status.data.data.errorType, 'REPOSITORY_SIZE_EXCEEDED');
    assert.equal(await usageOf(user), 0);
    assert.equal(env.flask.count('POST /repository/summarize-readme'), 0);

    // 분석하지 못한 저장소는 이슈를 가져왔더라도 이슈 목록에 나오지 않는다.
    await waitFor(async () => (await env.query('SELECT * FROM issues')).length === 1);
    assert.equal((await env.call('GET', '/issues', { user })).data.data.length, 0);

    assert.equal((await analyze(user)).status, 202);
  });

  test('분석 서버에 연결하지 못하면 분석 중으로 남지 않는다', async () => {
    const user = await env.createUser();
    mockRepository();
    env.flask.on('POST /repository/index', { status: 500, body: {} });
    await analyze(user);

    await waitFor(async () => {
      const [row] = await env.query('SELECT analysis_status FROM repositories');
      return row.analysis_status === 'failed';
    });
    await waitFor(async () => (await usageOf(user)) === 0);
  });

  test('동시에 요청해도 한 번만 분석하고 한 번만 센다', async () => {
    const [first, second] = [await env.createUser('a'), await env.createUser('b')];
    mockRepository();
    const results = await Promise.all([analyze(first), analyze(second)]);

    assert.deepEqual(results.map((item) => item.status), [202, 202]);
    await waitFor(() => env.flask.count('POST /repository/index') === 2);
    assert.equal((await usageOf(first)) + (await usageOf(second)), 1);
    assert.equal((await env.query('SELECT * FROM user_tracked_repositories')).length, 2);
  });

  test('이미 분석한 저장소는 횟수를 쓰지 않고 저장된 결과를 본다', async () => {
    const [first, second] = [await env.createUser('a'), await env.createUser('b')];
    const repoId = await createAnalyzedRepository(first);
    await env.query('UPDATE repositories SET last_analyzed_at = NOW() - INTERVAL 1 YEAR');
    env.flask.reset();

    for (const user of [first, second]) {
      const response = await analyze(user);
      assert.equal(response.data.data.isExistingResult, true);
      assert.equal(response.data.data.repoId, repoId);
    }
    assert.equal(await usageOf(second), 0);
    assert.equal(env.flask.requests.length, 0);
  });

  test('운영자는 다시 분석할 수 있고 바뀌지 않은 설명은 번역하지 않는다', async () => {
    const user = await createOwner();
    await createAnalyzedRepository(user);
    env.flask.requests.length = 0;
    env.github.on('GET /repos/pallets/flask/issues', { status: 200, body: [githubIssue(2)] });

    const { data } = await analyze(user);
    await waitFor(async () => {
      const rows = await env.query('SELECT state FROM issues ORDER BY github_issue_number');
      return rows.map((row) => row.state).join() === 'closed,open';
    }, '목록에서 빠진 이슈가 닫히지 않았습니다.');
    // 다시 분석하는 동안에도 이전 결과를 쓸 수 있다.
    const tracked = await env.call('GET', '/repositories/tracked', { user });
    assert.equal(tracked.data.repositories.length, 1);

    await sendCallback();
    assert.equal(await usageOf(user), 0);
    const status = await env.call('GET', `/repositories/${data.data.repoId}/status`, { user });
    assert.equal(status.data.data.status, 'completed');
    // README가 바뀌었는지는 요약을 저장해 둔 분석 서버가 확인한다.
    assert.deepEqual(
      env.flask.requests.map((item) => item.path),
      ['/repository/index', '/repository/summarize-readme']
    );
  });

  test('요약에 실패해도 분석은 끝난다', async () => {
    const user = await env.createUser();
    mockRepository();
    env.flask.on('POST /repository/summarize-readme', { status: 502, body: {} });
    const { data } = await analyze(user);
    await waitFor(() => env.flask.count('POST /repository/index'));

    assert.equal((await sendCallback()).data.applied, true);
    const path = `/repositories/${data.data.repoId}/details`;
    const details = (await env.call('GET', path, { user })).data.data;
    assert.equal(details.analysisStatus, 'completed');
    assert.equal(details.readmeSummaryGpt, null);
  });

  test('콜백을 받지 못해도 상태 조회로 끝난 분석을 반영한다', async () => {
    const user = await env.createUser();
    mockRepository();
    const { data } = await analyze(user);
    const path = `/repositories/${data.data.repoId}/status`;
    const job = (values) =>
      env.flask.on('GET /repository/status/pallets/flask', { data: values });

    job({ status: 'indexing', progress: 40, current_step: '임베딩' });
    const running = await env.call('GET', path, { user });
    assert.deepEqual(
      [running.data.data.status, running.data.data.progress],
      ['analyzing', 40]
    );

    // 이전 분석의 결과는 이번 결과로 쓰지 않는다.
    job({ status: 'completed', commit_sha: COMMIT, completed_at: '2026-01-01T00:00:00Z' });
    assert.equal((await env.call('GET', path, { user })).data.data.status, 'analyzing');

    // 방금 끝났으면 콜백을 기다린다.
    job({ status: 'completed', commit_sha: COMMIT, completed_at: new Date(Date.now() + 1000) });
    const finishing = (await env.call('GET', path, { user })).data.data;
    assert.deepEqual([finishing.status, finishing.progress], ['analyzing', 99]);

    await env.query('UPDATE repositories SET analysis_started_at = NOW() - INTERVAL 10 MINUTE');
    job({
      status: 'completed',
      commit_sha: COMMIT,
      completed_at: new Date(Date.now() - 60_000).toISOString(),
    });
    assert.equal((await env.call('GET', path, { user })).data.data.status, 'completed');
  });

  test('분석 서버에서 작업이 사라지면 실패로 끝낸다', async () => {
    const user = await env.createUser();
    mockRepository();
    const { data } = await analyze(user);
    const path = `/repositories/${data.data.repoId}/status`;
    env.flask.on('GET /repository/status/pallets/flask', {
      status: 404,
      body: { error_code: 'INDEX_NOT_FOUND' },
    });

    assert.equal((await env.call('GET', path, { user })).data.data.status, 'analyzing');
    await env.query('UPDATE repositories SET analysis_started_at = NOW() - INTERVAL 10 MINUTE');
    const status = await env.call('GET', path, { user });
    assert.equal(status.data.data.errorType, 'INDEXING_INTERRUPTED');
  });

  test('분석할 수 없는 저장소는 이유를 구분해 알린다', async () => {
    const user = await env.createUser();
    const cases = [
      [{ private: true }, 'REPOSITORY_ACCESS_DENIED'],
      [{ archived: true }, 'REPOSITORY_ARCHIVED'],
      [{ disabled: true }, 'REPOSITORY_DISABLED'],
    ];
    for (const [repository, errorType] of cases) {
      mockRepository({ repository });
      assert.equal((await analyze(user)).data.errorType, errorType);
    }

    env.github.on('GET /repos/pallets/flask', { status: 404 });
    assert.equal((await analyze(user)).data.errorType, 'REPOSITORY_NOT_FOUND');
    env.github.on('GET /repos/pallets/flask', {
      status: 403,
      headers: { 'x-ratelimit-remaining': '0' },
    });
    assert.equal((await analyze(user)).data.errorType, 'GITHUB_RATE_LIMIT_EXCEEDED');
    assert.equal(await usageOf(user), 0);
  });

  test('GitHub 토큰이 없으면 로그인 토큰을 대신 쓰지 않는다', async () => {
    const user = await env.createUser();
    const response = await env.call('POST', '/repositories/analyze', {
      body: { repoUrl: REPO_URL },
      headers: { Authorization: `Bearer ${user.token}` },
    });
    assert.equal(response.data.errorType, 'GITHUB_AUTH_REQUIRED');
    assert.equal(env.github.requests.length, 0);
  });

  test('예전에 한 번 분석했으면 AI 서버를 부르지 않고 초기화하면 다시 할 수 있다', async () => {
    const user = await env.createUser();
    await env.query(
      "INSERT INTO usage_counts VALUES (?, 'repository_analysis', '2026-01-01', 1)",
      [user.githubId]
    );
    mockRepository();
    const response = await analyze(user);
    assert.equal(response.status, 429);
    assert.equal(response.data.errorType, 'USAGE_LIMIT_EXCEEDED');
    assert.equal(env.flask.requests.length, 0);

    const { default: UsageModel } = await import('../models/Usage.js');
    await UsageModel.reset(user.githubId);
    assert.equal((await analyze(user)).status, 202);
  });

  test('큰 저장소와 횟수 제한은 운영자에게 적용하지 않는다', async () => {
    const [user, owner] = [await env.createUser(), await createOwner()];
    mockRepository({ repository: { size: 200 * 1024 } });

    const rejected = await analyze(user);
    assert.equal(rejected.data.errorType, 'REPOSITORY_SIZE_EXCEEDED');
    assert.equal(await usageOf(user), 0);
    assert.equal(env.flask.requests.length, 0);

    assert.equal((await analyze(owner)).status, 202);
    const indexing = await waitFor(() => env.flask.requests[0]);
    assert.equal('max_source_mb' in indexing.body, false);

    const accounts = [user, owner].map((item) => env.call('GET', '/account', { user: item }));
    const [visitor, operator] = (await Promise.all(accounts)).map((item) => item.data.data);
    assert.deepEqual(visitor.sizeLimits, { repositoryMb: 100, sourceMb: 1 });
    assert.deepEqual(visitor.usage[0], { kind: 'repository_analysis', used: 0, limit: 1 });
    assert.equal(operator.sizeLimits, null);
    assert.ok(operator.usage.every((item) => item.limit === null));
  });

  test('즐겨찾기를 바꾸고 내 저장소에서 삭제한다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const repoId = await createAnalyzedRepository(user);
    const favorite = (who) =>
      env.call('PATCH', `/repositories/${repoId}/favorite`, {
        user: who,
        body: { isFavorite: true },
      });

    assert.equal((await favorite(other)).status, 404);
    assert.equal((await favorite(user)).status, 200);
    const list = () => env.call('GET', '/repositories/tracked', { user });
    assert.equal((await list()).data.repositories[0].isFavorite, true);

    const remove = () => env.call('DELETE', `/repositories/tracked/${repoId}`, { user });
    assert.equal((await remove()).status, 200);
    assert.equal((await remove()).status, 404);
    assert.equal((await list()).data.repositories.length, 0);
  });
});

describe('이슈', () => {
  const RESULT = {
    summary: '요약',
    solutionSuggestion: '해결',
    commitSha: COMMIT,
    relatedFiles: [
      { path: 'src/b.py', githubUrl: 'https://github.com/b' },
      { path: 'src/a.py', githubUrl: 'https://github.com/a' },
    ],
    codeSnippets: [
      {
        file: 'src/b.py',
        startLine: 3,
        endLine: 9,
        code: 'x = 1',
        explanation: '관련 있음',
        githubUrl: 'https://github.com/b#L3-L9',
      },
    ],
  };

  test('분석 결과를 저장하고 다음에는 저장된 결과를 돌려준다', async () => {
    const user = await env.createUser();
    const repoId = await createAnalyzedRepository(user);
    env.flask.on('POST /issue/analyze-issue', RESULT);
    env.github.on('GET /repos/pallets/flask/issues/1/comments', {
      status: 200,
      body: [{ id: 1, user: null, body: '댓글', created_at: '2026-01-03T00:00:00Z' }],
    });
    const request = () => env.call('POST', `/issues/${repoId}/1/analyze`, { user });

    // 화면이 동시에 두 번 요청해도 분석은 한 번만 한다.
    const [first, second] = await Promise.all([request(), request()]);
    assert.deepEqual(first.data, second.data);
    await request();
    assert.equal(env.flask.count('POST /issue/analyze-issue'), 1);
    assert.equal(await usageOf(user, 'issue_analysis'), 1);

    const detail = await env.call('GET', `/repositories/${repoId}/issues/1`, { user });
    assert.deepEqual(detail.data.data.aiAnalysis, first.data.data);
    assert.deepEqual(
      detail.data.data.aiAnalysis.relatedFiles.map((file) => file.path),
      ['src/b.py', 'src/a.py']
    );
    assert.equal(detail.data.data.comments[0].user, null);
    assert.deepEqual(detail.data.data.labels, [{ name: 'bug', color: '#d73a4a' }]);
  });

  test('AI가 실패하면 결과를 저장하지 않고 다시 시도할 수 있다', async () => {
    const user = await env.createUser();
    const repoId = await createAnalyzedRepository(user);
    const request = () => env.call('POST', `/issues/${repoId}/1/analyze`, { user });

    env.flask.on('POST /issue/analyze-issue', {
      status: 502,
      body: { error_code: 'GENERATION_FAILED' },
    });
    assert.equal((await request()).data.errorType, 'GENERATION_FAILED');
    // 저장하다 실패해도 요약만 남지 않는다.
    env.flask.on('POST /issue/analyze-issue', {
      ...RESULT,
      relatedFiles: [{ path: null, githubUrl: 'x' }],
    });
    assert.equal((await request()).status, 500);

    const [issue] = await env.query('SELECT * FROM issues');
    assert.equal(issue.summary_gpt, null);
    assert.equal(await usageOf(user, 'issue_analysis'), 0);

    env.flask.on('POST /issue/analyze-issue', RESULT);
    assert.equal((await request()).data.data.summary, '요약');
  });

  test('내 저장소의 이슈만 검색하고 최근 본 이슈를 기록한다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    await createAnalyzedRepository(user, {
      issues: [githubIssue(1, { title: '100% 오류' }), githubIssue(2, { title: '100 오류' })],
    });
    const list = (who, query = '') => env.call('GET', `/issues${query}`, { user: who });

    assert.equal((await list(user)).data.data.length, 2);
    assert.equal((await list(other)).data.data.length, 0);
    const found = (await list(user, `?search=${encodeURIComponent('100%')}`)).data.data;
    assert.deepEqual(found.map((issue) => issue.githubIssueNumber), [1]);
    assert.equal((await list(user, '?state=wrong')).status, 400);

    const saved = await env.call('POST', `/issues/${found[0].issueId}/recent`, { user });
    assert.equal(saved.status, 200);
    assert.equal((await env.call('POST', '/issues/999999/recent', { user })).status, 404);
    const recent = await env.call('GET', '/issues/recent?search=flask', { user });
    assert.equal(recent.data.data[0].githubIssueNumber, 1);
    assert.ok(recent.data.data[0].viewedAt);

    // 고정한 이슈는 다시 불러와도 맨 위에 있다.
    const before = (await list(user)).data.data.map((issue) => issue.issueId);
    const pin = (issueId, isPinned) =>
      env.call('PATCH', `/issues/${issueId}/pin`, { user, body: { isPinned } });
    await pin(before[1], true);
    const pinned = (await list(user)).data.data;
    assert.deepEqual(
      pinned.map((issue) => [issue.issueId, issue.isPinned]),
      [[before[1], true], [before[0], false]]
    );
    await pin(before[1], false);
    assert.deepEqual((await list(user)).data.data.map((issue) => issue.issueId), before);
    assert.equal((await pin(999999, true)).status, 404);
  });
});

describe('질문', () => {
  const ask = (user, repoId, content = '질문') =>
    env.call('POST', '/chatbot/messages', { user, body: { repoId, content } });
  const messages = async (user, repoId) =>
    (await env.call('GET', `/chatbot/messages?repoId=${repoId}`, { user })).data.messages;

  test('이전 대화를 함께 보내고 사용자마다 따로 저장한다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const repoId = await createAnalyzedRepository(user);
    const sources = [{ path: 'src/a.py', startLine: 1, endLine: 2, githubUrl: 'u' }];
    env.flask.on('POST /chatbot/ask-repository', { answer: '답변', sources });

    await ask(user, repoId, '첫 질문');
    const { data } = await ask(user, repoId, '둘째 질문');
    assert.deepEqual(data, { success: true, answer: '답변', sources });

    const sent = env.flask.requests.at(-1).body;
    assert.equal(sent.repo_name, 'pallets/flask');
    assert.deepEqual(
      sent.messages.map((message) => message.content),
      ['첫 질문', '답변', '둘째 질문']
    );
    const saved = await messages(user, repoId);
    assert.equal(saved.length, 4);
    assert.deepEqual(saved[1].sources, sources);
    assert.deepEqual(await messages(other, repoId), []);

    await env.call('DELETE', `/chatbot/messages?repoId=${repoId}`, { user });
    assert.deepEqual(await messages(user, repoId), []);
  });

  test('답변에 실패한 질문은 저장하거나 세지 않는다', async () => {
    const user = await env.createUser();
    const repoId = await createAnalyzedRepository(user);
    env.flask.on('POST /chatbot/ask-repository', {
      status: 404,
      body: { error_code: 'INDEX_NOT_FOUND' },
    });

    const response = await ask(user, repoId);
    assert.equal(response.data.errorType, 'ANALYSIS_REQUIRED');
    assert.deepEqual(await messages(user, repoId), []);
    assert.equal(await usageOf(user, 'chat_message'), 0);
  });

  test('사용자별 한도와 서비스 전체 한도를 지킨다', async () => {
    const [user, other] = [await env.createUser('a'), await env.createUser('b')];
    const repoId = await createAnalyzedRepository(user);
    env.flask.on('POST /chatbot/ask-repository', { answer: '답변', sources: [] });

    // 동시에 보내도 2번까지만 허용한다.
    const statuses = (
      await Promise.all([1, 2, 3, 4].map(() => ask(user, repoId)))
    ).map((item) => item.status);
    assert.deepEqual(statuses.sort(), [200, 200, 429, 429]);

    assert.equal((await ask(other, repoId)).status, 200);
    assert.match((await ask(other, repoId)).data.message, /서비스 전체/);
    assert.equal((await ask(await createOwner(), repoId)).status, 200);

    const account = await env.call('GET', '/account', { user });
    const usage = account.data.data.usage.find((item) => item.kind === 'chat_message');
    assert.deepEqual([usage.used, usage.limit], [2, 2]);
  });
});

describe('알림', () => {
  test('로그인 쿠키가 있어야 연결되고 내 분석 결과를 받는다', async () => {
    const user = await env.createUser();
    const { hashToken } = await import('../utils/tokenUtils.js');
    await env.query(
      `UPDATE users SET refresh_token = ?, refresh_token_expires_at = NOW() + INTERVAL 1 DAY
       WHERE user_id = ?`,
      [hashToken('session'), user.userId]
    );
    assert.equal((await env.call('GET', '/notification/stream')).status, 401);

    const stream = await fetch(`${env.url}/notification/stream`, {
      headers: { Cookie: 'refreshToken=session' },
    });
    const reader = stream.body.pipeThrough(new TextDecoderStream()).getReader();
    assert.match((await reader.read()).value, /connected/);

    mockRepository();
    await analyze(user);
    await sendCallback({ user_ids: [user.userId] });
    assert.match((await reader.read()).value, /analysis_complete/);
    await reader.cancel();
  });

  test('메일을 설정하지 않은 서버에서는 메일 알림을 켤 수 없다', async () => {
    const user = await env.createUser();
    const setting = await env.call('GET', '/notification/email', { user });
    assert.equal(setting.data.isAvailable, false);
    const response = await env.call('PUT', '/notification/email', {
      user,
      body: { isEnabled: true },
    });
    assert.equal(response.data.errorType, 'EMAIL_DISABLED');
  });
});

test('예상하지 못한 오류의 내용은 응답에 넣지 않는다', async () => {
  const user = await env.createUser();
  await env.query('RENAME TABLE licenses TO licenses_hidden');
  try {
    mockRepository();
    const response = await analyze(user);
    assert.equal(response.status, 500);
    assert.equal(response.data.errorType, 'INTERNAL_ERROR');
    assert.doesNotMatch(JSON.stringify(response.data), /licenses/);
  } finally {
    await env.query('RENAME TABLE licenses_hidden TO licenses');
  }
});
