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

  // 횟수와 저장소 크기 제한을 받지 않는 운영자의 GitHub 사용자 번호.
  // 사용자 이름은 바꾸거나 다른 사람이 다시 만들 수 있어 쓰지 않는다.
  ownerGithubId: integer('OWNER_GITHUB_ID', 0),

  // AI 비용을 막는 한도. lifetime은 계정마다 평생, daily는 모든 사용자를 합한 하루 횟수다.
  limits: {
    issue_analysis: {
      lifetime: integer('LIFETIME_ISSUE_ANALYSES', 3),
      daily: integer('DAILY_TOTAL_ISSUE_ANALYSES', 10),
    },
    chat_message: {
      lifetime: integer('LIFETIME_CHAT_MESSAGES', 5),
      daily: integer('DAILY_TOTAL_CHAT_MESSAGES', 20),
    },
    // 이슈를 볼 때 자동으로 확인하므로 사용자마다의 한도는 없다. 결과는 다시 쓴다.
    policy_check: {
      lifetime: Infinity,
      daily: integer('DAILY_TOTAL_POLICY_CHECKS', 50),
    },
  },

  // 운영자가 아닌 사용자가 분석할 수 있는 저장소의 크기. 이력까지 합한 값이라 정확하지
  // 않지만 내려받기 전에 알 수 있다. 코드의 크기는 분석 서버가 확인한다.
  maxRepositoryMb: integer('USER_MAX_REPOSITORY_MB', 500),
};

export default config;
