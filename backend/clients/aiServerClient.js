import config from '../config.js';
import { AppError } from '../utils/errors.js';

const DEFAULT_TIMEOUT_MS = 15_000;
// Gemini 재시도까지 기다린다.
const GENERATION_TIMEOUT_MS = 180_000;
// 분석을 마무리하는 동안 기다리는 요약과 번역은 늦으면 건너뛴다.
const DESCRIPTION_TIMEOUT_MS = 30_000;

async function request(method, path, body, timeout = DEFAULT_TIMEOUT_MS) {
  let response;
  try {
    response = await fetch(`${config.aiServerUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Token': config.internalApiToken,
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (error) {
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

  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  throw toError(response.status, data);
}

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

// maxSourceMb를 주면 분석할 코드가 그보다 큰 저장소를 거부한다.
async function requestIndexing(repoUrl, { userId, maxSourceMb }) {
  const { data } = await request('POST', '/repository/index', {
    repo_url: repoUrl,
    user_id: userId,
    max_source_mb: maxSourceMb,
  });
  return data;
}

// 분석한 적이 없는 저장소면 null
async function getIndexingStatus(fullName) {
  try {
    const { data } = await request('GET', `/repository/status/${fullName}`);
    return data;
  } catch (error) {
    if (error.errorType === 'ANALYSIS_REQUIRED') return null;
    throw error;
  }
}

// 분석한 README를 요약한다. README가 없으면 null
async function summarizeReadme(fullName) {
  const { data } = await request(
    'POST',
    '/repository/summarize-readme',
    { repo_name: fullName },
    DESCRIPTION_TIMEOUT_MS
  );
  return data.summary;
}

async function translate(text) {
  const { data } = await request(
    'POST',
    '/repository/translate',
    { text: text.slice(0, 1000) },
    DESCRIPTION_TIMEOUT_MS
  );
  return data.translated_text;
}

async function analyzeIssue({ repoUrl, title, body }) {
  return request(
    'POST',
    '/issue/analyze-issue',
    { repoUrl, title, body: body ?? '' },
    GENERATION_TIMEOUT_MS
  );
}

async function askRepository(fullName, messages) {
  return request(
    'POST',
    '/chatbot/ask-repository',
    { repo_name: fullName, messages },
    GENERATION_TIMEOUT_MS
  );
}

export default {
  requestIndexing,
  getIndexingStatus,
  summarizeReadme,
  translate,
  analyzeIssue,
  askRepository,
};
