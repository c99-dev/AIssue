import config from '../config.js';
import { AppError } from '../utils/errors.js';

const DEFAULT_TIMEOUT_MS = 15_000;
// Gemini 재시도까지 기다린다.
const GENERATION_TIMEOUT_MS = 180_000;
// 분석을 마무리하는 동안 기다리는 요약과 번역은 늦으면 건너뛴다.
const DESCRIPTION_TIMEOUT_MS = 30_000;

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
    if (!response.ok) {
      throw toError(response.status, await response.json().catch(() => null));
    }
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

const request = (method, path, body, timeout) =>
  send(method, path, { body, timeout }, (response) => response.json());

function toError(status, data) {
  if (data?.error_code === 'INDEX_NOT_FOUND') {
    return new AppError(
      409,
      'ANALYSIS_REQUIRED',
      '저장소를 다시 분석해야 이용할 수 있습니다.'
    );
  }
  if (status === 400) {
    return new AppError(400, data?.error_code, data?.message);
  }
  return new AppError(
    502,
    data?.error_code ?? 'AI_SERVER_ERROR',
    'AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
    { cause: `분석 서버 응답 ${status}` }
  );
}

const repositoryPath = (fullName, action) => `/repositories/${fullName}/${action}`;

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

// maxSourceMb를 주면 분석할 코드가 그보다 큰 저장소를 거부한다.
async function requestIndexing(fullName, { userId, maxSourceMb }) {
  await request('POST', repositoryPath(fullName, 'index'), {
    user_id: userId,
    max_source_mb: maxSourceMb,
  });
}

// 분석한 적이 없는 저장소면 null
async function getIndexingJob(fullName) {
  try {
    return toCamelCase(await request('GET', repositoryPath(fullName, 'status')));
  } catch (error) {
    if (error.errorType === 'ANALYSIS_REQUIRED') return null;
    throw error;
  }
}

// 분석한 README를 요약한다. README가 없으면 null
async function summarizeReadme(fullName) {
  const { summary } = await request(
    'POST',
    repositoryPath(fullName, 'readme-summary'),
    undefined,
    DESCRIPTION_TIMEOUT_MS
  );
  return summary;
}

async function translate(text) {
  const translated = await request(
    'POST',
    '/translations',
    { text: text.slice(0, 1000) },
    DESCRIPTION_TIMEOUT_MS
  );
  return translated.text;
}

async function analyzeIssue(fullName, { title, body }) {
  return toCamelCase(
    await request(
      'POST',
      repositoryPath(fullName, 'issue-analysis'),
      { title, body: body ?? '' },
      GENERATION_TIMEOUT_MS
    )
  );
}

// 답변을 만드는 동안 받은 step과 text 이벤트를 onEvent로 넘기고, 끝나면 전체 답변을 돌려준다.
async function chat(fullName, messages, onEvent) {
  const options = { body: { messages }, timeout: GENERATION_TIMEOUT_MS };
  return send('POST', repositoryPath(fullName, 'chat'), options, async (response) => {
    for await (const line of readLines(response.body)) {
      const event = toCamelCase(JSON.parse(line));
      if (event.type === 'error') {
        throw toError(502, { error_code: event.errorCode });
      }
      if (event.type === 'done') return { answer: event.answer, sources: event.sources };
      onEvent(event);
    }
    throw new Error('답변이 끝나기 전에 응답이 끊겼습니다.');
  });
}

async function* readLines(body) {
  let rest = '';
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split('\n');
    rest = lines.pop();
    yield* lines;
  }
}

const getUsage = async (days) =>
  toCamelCase(await request('GET', `/usage?days=${days}`));

export default {
  requestIndexing,
  getIndexingJob,
  summarizeReadme,
  translate,
  analyzeIssue,
  chat,
  getUsage,
};
