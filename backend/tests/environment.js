// 테스트마다 실제 MySQL과 앱을 띄우고, GitHub와 Flask 분석 서버는 로컬 HTTP 대역으로 바꾼다.
import http from 'node:http';
import jwt from 'jsonwebtoken';
import mysql from 'mysql2/promise';
import { setupDatabase } from '../database/setup.js';

const JWT_SECRET = 'test-jwt-secret-test-jwt-secret-test';
export const INTERNAL_TOKEN = 'test-internal-token';
export const OWNER_GITHUB_ID = 1;
let nextGithubId = 1000;

async function listen(handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

// 경로별 응답을 테스트에서 정하는 HTTP 서버
async function createFakeServer() {
  const routes = new Map();
  const requests = [];
  const { server, url } = await listen(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const path = req.url.split('?')[0];
    const request = {
      method: req.method,
      path,
      query: new URL(req.url, 'http://localhost').searchParams,
      headers: req.headers,
      body: chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined,
    };
    requests.push(request);

    const route = routes.get(`${req.method} ${path}`);
    const result = typeof route === 'function' ? await route(request) : route;
    const { status = 200, body = result, headers = {} } = Number.isInteger(result?.status)
      ? result
      : { status: result === undefined ? 404 : 200 };
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    if (!body?.[Symbol.asyncIterator]) {
      res.end(status === 204 ? undefined : JSON.stringify(body ?? {}));
      return;
    }
    // 나눠 보내는 응답. 도중에 오류를 던지면 연결이 끊긴 것처럼 닫는다.
    try {
      for await (const event of body) res.write(`${JSON.stringify(event)}\n`);
      res.end();
    } catch {
      res.destroy();
    }
  });
  return {
    url,
    requests,
    on: (route, result) => routes.set(route, result),
    count: (route) =>
      requests.filter((item) => `${item.method} ${item.path}` === route).length,
    reset: () => {
      routes.clear();
      requests.length = 0;
    },
    close: () => server.close(),
  };
}

// CI에서는 준비된 MySQL을 쓰고, 로컬에서는 임시 MySQL을 내려받아 실행한다.
async function startMysql() {
  if (process.env.TEST_MYSQL_HOST) {
    return {
      host: process.env.TEST_MYSQL_HOST,
      port: process.env.TEST_MYSQL_PORT || '3306',
      user: process.env.TEST_MYSQL_USER || 'root',
      password: process.env.TEST_MYSQL_PASSWORD || '',
      stop: async () => {},
    };
  }
  const { createDB } = await import('mysql-memory-server');
  const db = await createDB({ version: '8.4.x', logLevel: 'ERROR' });
  return {
    host: '127.0.0.1',
    port: String(db.port),
    user: db.username,
    password: '',
    stop: () => db.stop(),
  };
}

export async function startEnvironment() {
  const [db, github, flask] = await Promise.all([
    startMysql(),
    createFakeServer(),
    createFakeServer(),
  ]);

  const database = 'aissue_test';
  const admin = await mysql.createConnection({
    host: db.host,
    port: Number(db.port),
    user: db.user,
    password: db.password,
    multipleStatements: true,
  });
  await admin.query(`DROP DATABASE IF EXISTS ${database}`);
  await admin.query(`CREATE DATABASE ${database} CHARACTER SET utf8mb4`);
  await admin.query(`USE ${database}`);
  await setupDatabase(admin);

  Object.assign(process.env, {
    JWT_SECRET,
    INTERNAL_API_TOKEN: INTERNAL_TOKEN,
    FRONTEND_URL: 'https://aissue.test',
    FLASK_API_URL: flask.url,
    GITHUB_API_URL: github.url,
    GITHUB_OAUTH_URL: `${github.url}/login/oauth`,
    GITHUB_CLIENT_ID: 'client-id',
    GITHUB_CLIENT_SECRET: 'client-secret',
    GITHUB_REDIRECT_URI: 'https://aissue.test/oauth/callback',
    MYSQL_HOST: db.host,
    MYSQL_PORT: db.port,
    MYSQL_USER: db.user,
    MYSQL_PASSWORD: db.password,
    MYSQL_DATABASE: database,
    SERVICE_MAIL: '',
    SERVICE_PASSWORD: '',
    OWNER_GITHUB_ID: String(OWNER_GITHUB_ID),
    LIFETIME_REPOSITORY_ANALYSES: '1',
    LIFETIME_ISSUE_ANALYSES: '3',
    LIFETIME_CHAT_MESSAGES: '2',
    DAILY_TOTAL_CHAT_MESSAGES: '3',
    USER_MAX_REPOSITORY_MB: '100',
    USER_MAX_SOURCE_MB: '1',
  });

  // config.js가 환경 변수를 읽으므로 설정한 뒤에 불러온다.
  const { default: app } = await import('../app.js');
  const { default: Database } = await import('../database/database.js');
  const { default: notificationService } = await import('../services/notificationService.js');
  const { server, url } = await listen(app);

  async function createUser(username = 'octocat', githubId = nextGithubId++) {
    const { insertId } = await Database.query(
      'INSERT INTO users (github_user_id, username) VALUES (?, ?)',
      [githubId, username]
    );
    const token = jwt.sign({ userId: insertId, githubId, username }, JWT_SECRET, {
      expiresIn: '5m',
    });
    return { userId: insertId, githubId, token };
  }

  // 로그인한 사용자로 요청한다. 쿠키와 헤더는 options로 덮어쓴다.
  async function call(method, path, { user, body, cookies = {}, headers = {} } = {}) {
    const cookie = Object.entries({
      ...(user && { githubAccessToken: 'github-user-token' }),
      ...cookies,
    })
      .map(([name, value]) => `${name}=${value}`)
      .join('; ');
    const response = await fetch(`${url}${path}`, {
      method,
      redirect: 'manual',
      headers: {
        ...(user && { Authorization: `Bearer ${user.token}` }),
        ...(cookie && { Cookie: cookie }),
        ...(body && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body && JSON.stringify(body),
    });
    const isStream = response.headers.get('content-type')?.includes('ndjson');
    const data = isStream
      ? (await response.text()).trim().split('\n').map((line) => JSON.parse(line))
      : await response.json().catch(() => null);
    return { status: response.status, data, headers: response.headers };
  }

  async function reset() {
    github.reset();
    flask.reset();
    await admin.query('DELETE FROM users; DELETE FROM repositories; DELETE FROM usage_counts;');
  }

  async function stop() {
    notificationService.closeAll();
    server.closeAllConnections();
    server.close();
    github.close();
    flask.close();
    await Database.close();
    await admin.end();
    await db.stop();
  }

  return { url, github, flask, admin, query: Database.query, createUser, call, reset, stop };
}

// 백그라운드 작업이 끝날 때까지 조건을 확인한다.
export async function waitFor(check, message = '조건을 만족하지 않았습니다.') {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const result = await check();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  throw new Error(message);
}
