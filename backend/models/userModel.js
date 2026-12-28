import Database from '../database/database.js';

function toUser(row) {
  if (!row) return null;
  return {
    userId: row.user_id,
    githubId: row.github_user_id,
    username: row.username,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at,
  };
}

async function findById(userId) {
  const [row] = await Database.query('SELECT * FROM users WHERE user_id = ?', [
    userId,
  ]);
  return toUser(row);
}

// 로그인할 때마다 GitHub에서 바뀐 이름과 사진을 반영한다.
async function upsertGithubUser({ githubId, username, avatarUrl }) {
  await Database.query(
    `INSERT INTO users (github_user_id, username, avatar_url)
     VALUES (?, ?, ?) AS new
     ON DUPLICATE KEY UPDATE username = new.username, avatar_url = new.avatar_url`,
    [githubId, username, avatarUrl]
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

// 대화와 이슈 목록은 외래키로 함께 지워진다. 사용량은 한도를 다시 받지 못하게 남긴다.
async function deleteById(userId) {
  await Database.query('DELETE FROM users WHERE user_id = ?', [userId]);
}

export default {
  findById,
  findByUsername,
  upsertGithubUser,
  saveRefreshToken,
  findByRefreshToken,
  clearRefreshToken,
  deleteById,
};
