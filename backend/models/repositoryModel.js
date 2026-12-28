import Database from '../database/database.js';

// 서버가 함께 꺼져 끝나지 않은 분석은 이 시간이 지나면 다시 시작할 수 있다.
const STALE_ANALYSIS_HOURS = 2;

export function toRepository(row) {
  if (!row) return null;
  return {
    repoId: row.repo_id,
    githubRepoId: row.github_repo_id,
    fullName: row.full_name,
    name: row.full_name.split('/')[1],
    description: row.description,
    descriptionOriginal: row.description_original,
    htmlUrl: row.html_url,
    defaultBranch: row.default_branch,
    licenseSpdxId: row.license_spdx_id,
    licenseFilename: row.license_filename,
    readmeFilename: row.readme_filename,
    readmeSummary: row.readme_summary,
    star: row.star,
    fork: row.fork,
    prTotalCount: row.pr_total_count,
    issueTotalCount: row.issue_total_count,
    analysisStatus: row.analysis_status,
    analysisRequestedBy: row.analysis_requested_by,
    analysisStartedAt: row.analysis_started_at,
    analysisCompletedAt: row.analysis_completed_at,
    analysisErrorCode: row.analysis_error_code,
    analysisErrorMessage: row.analysis_error_message,
    lastAnalyzedAt: row.last_analyzed_at,
    analyzedCommitSha: row.analyzed_commit_sha,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function findOne(column, value) {
  const [row] = await Database.query(
    `SELECT * FROM repositories WHERE ${column} = ?`,
    [value]
  );
  return toRepository(row);
}

const findById = (repoId) => findOne('repo_id', repoId);
const findByGithubId = (githubRepoId) => findOne('github_repo_id', githubRepoId);

// 이름이 바뀐 저장소의 옛 행이 남을 수 있어 최근에 분석한 것을 고른다.
async function findByFullName(fullName) {
  const [row] = await Database.query(
    `SELECT * FROM repositories WHERE full_name = ?
     ORDER BY analysis_started_at DESC LIMIT 1`,
    [fullName]
  );
  return toRepository(row);
}

// 분석을 요청할 때 GitHub의 최신 정보를 반영한다. 설명이 바뀌면 번역할 때까지 원문을 보여 준다.
async function upsert(info) {
  const { insertId } = await Database.query(
    `INSERT INTO repositories
       (github_repo_id, full_name, description, description_original, html_url,
        default_branch, star, fork, license_spdx_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?,
       (SELECT license_spdx_id FROM licenses WHERE license_spdx_id = ?))
     ON DUPLICATE KEY UPDATE
       repo_id = LAST_INSERT_ID(repo_id),
       full_name = VALUES(full_name),
       description = IF(description_original <=> VALUES(description_original),
                        description, VALUES(description)),
       description_original = VALUES(description_original),
       html_url = VALUES(html_url),
       default_branch = VALUES(default_branch),
       star = VALUES(star),
       fork = VALUES(fork),
       license_spdx_id = VALUES(license_spdx_id)`,
    [
      info.githubRepoId,
      info.fullName,
      info.description,
      info.description,
      info.htmlUrl,
      info.defaultBranch,
      info.star,
      info.fork,
      info.licenseSpdxId,
    ]
  );
  return insertId;
}

// 열 이름은 이 파일에서만 정하고 값은 모두 바인딩한다.
async function update(repoId, columns) {
  await Database.query('UPDATE repositories SET ? WHERE repo_id = ?', [
    columns,
    repoId,
  ]);
}

const updateOpenCounts = (repoId, { issues, pullRequests }) =>
  update(repoId, { issue_total_count: issues, pr_total_count: pullRequests });

const updateDocumentPaths = (repoId, { readme, license }) =>
  update(repoId, { readme_filename: readme, license_filename: license });

const updateReadmeSummary = (repoId, summary) =>
  update(repoId, { readme_summary: summary });

const updateDescription = (repoId, description) => update(repoId, { description });

// 분석 중이 아닐 때만 시작한다. 동시에 요청하면 한쪽만 true를 받는다.
async function startAnalysis(repoId, userId) {
  const { affectedRows } = await Database.query(
    `UPDATE repositories
     SET analysis_status = 'analyzing', analysis_requested_by = ?,
         analysis_started_at = NOW(), analysis_completed_at = NULL,
         analysis_error_code = NULL, analysis_error_message = NULL
     WHERE repo_id = ?
       AND (analysis_status <> 'analyzing'
            OR analysis_started_at < NOW() - INTERVAL ? HOUR)`,
    [userId, repoId, STALE_ANALYSIS_HOURS]
  );
  return affectedRows > 0;
}

// 분석 중인 저장소의 결과를 저장한다. 이미 끝난 분석이면 false
async function finishAnalysis(repoId, { status, errorCode, errorMessage, commitSha }) {
  const columns =
    status === 'completed'
      ? { analyzed_commit_sha: commitSha }
      : {
          analysis_error_code: errorCode,
          analysis_error_message: errorMessage?.slice(0, 500),
        };
  const { affectedRows } = await Database.query(
    `UPDATE repositories
     SET ?, analysis_status = ?, analysis_completed_at = NOW(),
         last_analyzed_at = IF(? = 'completed', NOW(), last_analyzed_at)
     WHERE repo_id = ? AND analysis_status = 'analyzing'`,
    [columns, status, status, repoId]
  );
  return affectedRows > 0;
}

async function findLanguages(repoId) {
  const rows = await Database.query(
    `SELECT language_name, percentage, bytes_count
     FROM repository_languages WHERE repo_id = ? ORDER BY percentage DESC`,
    [repoId]
  );
  return rows.map((row) => ({
    languageName: row.language_name,
    percentage: Number(row.percentage),
    bytesCount: row.bytes_count,
  }));
}

async function replaceLanguages(repoId, languages) {
  await Database.transaction(async (query) => {
    await query('DELETE FROM repository_languages WHERE repo_id = ?', [repoId]);
    if (languages.length === 0) return;
    await query(
      `INSERT INTO repository_languages (repo_id, language_name, percentage, bytes_count)
       VALUES ?`,
      [languages.map((item) => [repoId, item.name, item.percentage, item.bytes])]
    );
  });
}

export default {
  findById,
  findByGithubId,
  findByFullName,
  upsert,
  updateOpenCounts,
  updateDocumentPaths,
  updateReadmeSummary,
  updateDescription,
  startAnalysis,
  finishAnalysis,
  findLanguages,
  replaceLanguages,
};
