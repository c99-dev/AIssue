// 사용자가 분석을 요청해 자기 목록에 담은 저장소
import Database from '../database/database.js';
import { toRepository } from './repositoryModel.js';

async function add(userId, repoId) {
  await Database.query(
    `INSERT INTO user_tracked_repositories (user_id, repo_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE tracked_at = NOW()`,
    [userId, repoId]
  );
}

async function remove(userId, repoId) {
  const { affectedRows } = await Database.query(
    'DELETE FROM user_tracked_repositories WHERE user_id = ? AND repo_id = ?',
    [userId, repoId]
  );
  return affectedRows > 0;
}

async function findOne(userId, repoId) {
  const [row] = await Database.query(
    'SELECT is_favorite FROM user_tracked_repositories WHERE user_id = ? AND repo_id = ?',
    [userId, repoId]
  );
  return { isTracked: Boolean(row), isFavorite: Boolean(row?.is_favorite) };
}

async function updateFavorite(userId, repoId, isFavorite) {
  const { affectedRows } = await Database.query(
    'UPDATE user_tracked_repositories SET is_favorite = ? WHERE user_id = ? AND repo_id = ?',
    [isFavorite, userId, repoId]
  );
  return affectedRows > 0;
}

async function updateLastViewed(userId, repoId) {
  await Database.query(
    'UPDATE user_tracked_repositories SET last_viewed_at = NOW() WHERE user_id = ? AND repo_id = ?',
    [userId, repoId]
  );
}

// 사용할 수 있는 저장소 목록. 다시 분석하는 동안에도 이전 결과가 있으면 보여 준다.
async function findAnalyzed(userId) {
  const rows = await Database.query(
    `SELECT r.*, t.is_favorite, l.language_name, l.percentage
     FROM user_tracked_repositories t
     JOIN repositories r ON r.repo_id = t.repo_id
     LEFT JOIN (
       SELECT repo_id, language_name, percentage,
         ROW_NUMBER() OVER (PARTITION BY repo_id ORDER BY percentage DESC, language_name) AS position
       FROM repository_languages
     ) l ON l.repo_id = r.repo_id AND l.position = 1
     WHERE t.user_id = ? AND r.last_analyzed_at IS NOT NULL
     ORDER BY t.tracked_at DESC`,
    [userId]
  );
  return rows.map((row) => ({
    ...toRepository(row),
    isFavorite: Boolean(row.is_favorite),
    primaryLanguage: row.language_name,
    primaryLanguagePercentage: row.percentage && Number(row.percentage),
  }));
}

// 진행 중인 분석과, 이유를 확인할 수 있게 하루 안에 실패한 분석
async function findInProgress(userId) {
  const rows = await Database.query(
    `SELECT r.*
     FROM user_tracked_repositories t
     JOIN repositories r ON r.repo_id = t.repo_id
     WHERE t.user_id = ?
       AND (r.analysis_status = 'analyzing'
            OR (r.analysis_status = 'failed'
                AND r.analysis_completed_at > NOW() - INTERVAL 1 DAY))
     ORDER BY r.analysis_started_at DESC`,
    [userId]
  );
  return rows.map(toRepository);
}

// 분석이 끝난 뒤 사용자가 아직 열어 보지 않은 저장소
async function findNewlyAnalyzed(userId, limit) {
  const rows = await Database.query(
    `SELECT r.*
     FROM user_tracked_repositories t
     JOIN repositories r ON r.repo_id = t.repo_id
     WHERE t.user_id = ? AND r.analysis_status = 'completed'
       AND (t.last_viewed_at IS NULL OR t.last_viewed_at < r.last_analyzed_at)
     ORDER BY r.last_analyzed_at DESC
     LIMIT ?`,
    [userId, limit]
  );
  return rows.map(toRepository);
}

export default {
  add,
  remove,
  findOne,
  updateFavorite,
  updateLastViewed,
  findAnalyzed,
  findInProgress,
  findNewlyAnalyzed,
};
