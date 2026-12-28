import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const env = process.env;

function required(name) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`환경 변수 ${name}이(가) 필요합니다.`);
  return value;
}

function integer(name, defaultValue) {
  const value = env[name]?.trim();
  if (!value) return defaultValue;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`환경 변수 ${name}은(는) 0 이상의 정수여야 합니다.`);
  }
  return number;
}

const frontendUrl = env.FRONTEND_URL || 'http://localhost:3000';

const config = {
  host: env.HOST || '127.0.0.1',
  port: integer('PORT', 3001),
  frontendUrl,
  // HTTPS로 서비스할 때만 Secure 쿠키를 쓴다. 로컬 HTTP에서는 저장되지 않는다.
  secureCookies: frontendUrl.startsWith('https://'),

  jwtSecret: required('JWT_SECRET'),
  // Flask 분석 서버와 같은 값을 써야 한다.
  internalApiToken: required('INTERNAL_API_TOKEN'),
  aiServerUrl: env.FLASK_API_URL || 'http://localhost:3002',

  github: {
    clientId: env.GITHUB_CLIENT_ID || '',
    clientSecret: env.GITHUB_CLIENT_SECRET || '',
    redirectUri: env.GITHUB_REDIRECT_URI || `${frontendUrl}/oauth/callback`,
    apiUrl: env.GITHUB_API_URL || 'https://api.github.com',
    oauthUrl: env.GITHUB_OAUTH_URL || 'https://github.com/login/oauth',
  },

  mysql: {
    host: required('MYSQL_HOST'),
    port: integer('MYSQL_PORT', 3306),
    user: required('MYSQL_USER'),
    password: env.MYSQL_PASSWORD || '',
    database: required('MYSQL_DATABASE'),
  },

  // 두 값이 모두 있을 때만 메일 알림을 켠다.
  mail: {
    user: env.SERVICE_MAIL || '',
    password: env.SERVICE_PASSWORD || '',
    enabled: Boolean(env.SERVICE_MAIL && env.SERVICE_PASSWORD),
  },

  // AI 호출 비용을 막는 한도. total은 모든 사용자를 합한 하루 한도다.
  limits: {
    repository_analysis: {
      monthlyFree: integer('MONTHLY_REPOSITORY_ANALYSES', 3),
      monthlyPro: integer('MONTHLY_REPOSITORY_ANALYSES_PRO', 30),
      daily: integer('DAILY_REPOSITORY_ANALYSES', 3),
      total: integer('DAILY_TOTAL_REPOSITORY_ANALYSES', 20),
    },
    issue_analysis: {
      daily: integer('DAILY_ISSUE_ANALYSES', 10),
      total: integer('DAILY_TOTAL_ISSUE_ANALYSES', 100),
    },
    chat_message: {
      monthlyFree: integer('MONTHLY_CHAT_MESSAGES', 100),
      daily: integer('DAILY_CHAT_MESSAGES', 30),
      total: integer('DAILY_TOTAL_CHAT_MESSAGES', 300),
    },
  },
};

export default config;
