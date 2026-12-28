import config from '../config.js';
import Database from '../database/database.js';
import { AppError } from '../utils/errors.js';

function toUser(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    githubId: row.github_user_id,
    username: row.username,
    email: row.email,
    avatarUrl: row.avatar_url,
    isOwner: row.github_user_id === config.ownerGithubId,
    createdAt: row.created_at,
  };
}

async function findById(userId) {
  const [row] = await Database.query('SELECT * FROM users WHERE user_id = ?', [
    userId,
  ]);
  return toUser(row);
}

// 로그인한 사용자를 찾는다. 계정을 지운 뒤에도 access token은 잠시 유효하다.
async function getById(userId) {
  const user = await findById(userId);
  if (!user) {
    throw new AppError(401, 'SESSION_EXPIRED', '계정을 찾을 수 없습니다. 다시 로그인해주세요.');
  }
  return user;
}

// 로그인할 때마다 GitHub에서 바뀐 이름과 사진을 반영한다.
async function upsertGithubUser({ githubId, username, email, avatarUrl }) {
  await Database.query(
    `INSERT INTO users (github_user_id, username, email, avatar_url)
     VALUES (?, ?, ?, ?) AS new
     ON DUPLICATE KEY UPDATE
       username = new.username, email = new.email, avatar_url = new.avatar_url`,
    [githubId, username, email, avatarUrl]
  );
  const [row] = await Database.query(
    'SELECT * FROM users WHERE github_user_id = ?',
    [githubId]
  );
  return toUser(row);
}

async function findByUsername(username) {
  const [row] = await Database.query(
    'SELECT * FROM users WHERE username = ? ORDER BY updated_at DESC LIMIT 1',
    [username]
  );
  return toUser(row);
}

async function saveRefreshToken(userId, hashedToken, expiresAt) {
  await Database.query(
    'UPDATE users SET refresh_token = ?, refresh_token_expires_at = ? WHERE user_id = ?',
    [hashedToken, expiresAt, userId]
  );
}

async function findByRefreshToken(hashedToken) {
  const [row] = await Database.query(
    'SELECT * FROM users WHERE refresh_token = ? AND refresh_token_expires_at > NOW()',
    [hashedToken]
  );
  return toUser(row);
}

async function clearRefreshToken(hashedToken) {
  await Database.query(
    'UPDATE users SET refresh_token = NULL, refresh_token_expires_at = NULL WHERE refresh_token = ?',
    [hashedToken]
  );
}

// 대화와 추적 목록은 외래키로 함께 지워진다. 사용량은 한도를 다시 받지 못하게 남긴다.
async function deleteUser(userId) {
  await Database.query('DELETE FROM users WHERE user_id = ?', [userId]);
}

async function findEmailSetting(userId) {
  const [row] = await Database.query(
    'SELECT email, is_email_notification FROM users WHERE user_id = ?',
    [userId]
  );
  return row
    ? { email: row.email, isEnabled: Boolean(row.is_email_notification) }
    : null;
}

async function updateEmailSetting(userId, isEnabled) {
  await Database.query(
    'UPDATE users SET is_email_notification = ? WHERE user_id = ?',
    [isEnabled, userId]
  );
}

export default {
  findById,
  getById,
  findByUsername,
  upsertGithubUser,
  saveRefreshToken,
  findByRefreshToken,
  clearRefreshToken,
  deleteUser,
  findEmailSetting,
  updateEmailSetting,
};
