import config from '../config.js';
import { AppError, badRequest } from '../utils/errors.js';

const DEFAULT_TIMEOUT_MS = 15_000;
// 짧은 글을 읽고 답하는 작업. AI 재시도까지 기다린다.
const POLICY_TIMEOUT_MS = 30_000;
const CHAT_TIMEOUT_MS = 180_000;
// 처음 보는 저장소의 코드를 내려받는 시간까지 기다린다.
const ANALYSIS_TIMEOUT_MS = 300_000;

// 사용자가 이유를 알면 다른 이슈를 고를 수 있는 오류. 분석 서버의 문구를 그대로 보여 준다.
const EXPLAINED_ERRORS = new Set(['REPOSITORY_SIZE_EXCEEDED', 'NO_SOURCE_FILES']);

// 응답을 읽는 중에도 시간 제한이나 연결 끊김을 만날 수 있어 read까지 함께 감싼다.
async function send(method, path, { body, timeout = DEFAULT_TIMEOUT_MS }, read) {
  try {
    const response = await fetch(`${config.aiServerUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': config.internalApiToken,
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) throw toError(await response.json().catch(() => null));
    return await read(response);
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'TimeoutError') {
      throw new AppError(
        504,
        'AI_SERVER_TIMEOUT',
        'AI 응답이 늦어지고 있습니다. 잠시 후 다시 시도해주세요.',
        { cause: error }
      );
    }
    throw new AppError(
      503,
      'AI_SERVER_UNAVAILABLE',
      'AI 분석 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.',
      { cause: error }
    );
  }
}

function toError(data) {
  const code = data?.error_code;
  if (EXPLAINED_ERRORS.has(code)) return badRequest(data.message, code);
  return new AppError(
    502,
    code ?? 'AI_SERVER_ERROR',
    'AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    { cause: data?.message }
  );
}

const requestJson = (method, path, options) =>
  send(method, path, options, async (response) => toCamelCase(await response.json()));

// 작업하는 동안 받은 이벤트를 onEvent로 넘기고, 끝나면 마지막 done 이벤트를 돌려준다.
const requestStream = (path, options, onEvent) =>
  send('POST', path, options, async (response) => {
    for await (const line of readLines(response.body)) {
      const event = JSON.parse(line);
      if (event.type === 'error') throw toError(event);
      if (event.type === 'done') return toCamelCase(event);
      onEvent(toCamelCase(event));
    }
    throw new Error('작업이 끝나기 전에 응답이 끊겼습니다.');
  });

async function* readLines(body) {
  let rest = '';
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split('\n');
    rest = lines.pop();
    yield* lines;
  }
}

// 분석 서버는 이름을 snake_case로 쓴다. 안쪽 객체까지 화면과 같은 camelCase로 바꾼다.
function toCamelCase(value) {
  if (Array.isArray(value)) return value.map(toCamelCase);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase()),
      toCamelCase(item),
    ])
  );
}

async function analyzeIssue(fullName, { issue, comments, allowChanges }, onEvent) {
  const body = {
    issue: {
      title: issue.title,
      body: issue.body,
      comments: comments.map((comment) => ({
        author: comment.author,
        body: comment.body,
        is_maintainer: comment.isMaintainer,
      })),
    },
    allow_changes: allowChanges,
  };
  const { analysis } = await requestStream(
    `/repositories/${fullName}/issue-analysis`,
    { body, timeout: ANALYSIS_TIMEOUT_MS },
    onEvent
  );
  return analysis;
}

// 분석한 커밋을 함께 보내 답변의 줄 번호가 분석 결과와 맞게 한다.
async function chat(fullName, { issue, analysis, messages }, onEvent) {
  const { commitSha, summary, discussion, cause, approach, verification, files } = analysis;
  const body = {
    commit_sha: commitSha,
    issue: { title: issue.title, body: issue.body },
    analysis: { summary, discussion, cause, approach, verification, files },
    // AI로 만든 코드를 받지 않는 프로젝트면 질문에도 고친 코드를 써 주지 않는다.
    allow_changes: analysis.changeStatus !== 'not_allowed',
    messages,
  };
  const { answer, sources } = await requestStream(
    `/repositories/${fullName}/chat`,
    { body, timeout: CHAT_TIMEOUT_MS },
    onEvent
  );
  return { answer, sources };
}

const readPolicy = (documents) =>
  requestJson('POST', '/contribution-policy', {
    body: { documents },
    timeout: POLICY_TIMEOUT_MS,
  });

const getUsage = (days) => requestJson('GET', `/usage?days=${days}`, {});

export default { analyzeIssue, chat, readPolicy, getUsage };
