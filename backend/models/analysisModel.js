import Database from '../database/database.js';

function toAnalysis(row) {
  return {
    ...row.result_json,
    contribution: row.contribution_json,
    commitSha: row.commit_sha,
    issueUpdatedAt: row.issue_updated_at,
    analyzedAt: row.analyzed_at,
    isExample: Boolean(row.is_example),
  };
}

// 아직 분석하지 않은 이슈면 null
async function findByIssueId(issueId) {
  const [row] = await Database.query('SELECT * FROM analyses WHERE issue_id = ?', [
    issueId,
  ]);
  return row ? toAnalysis(row) : null;
}

// 다시 분석한 결과는 이전 결과를 대신한다. 예시로 공개했는지는 그대로 둔다.
async function save(issueId, { result, contribution, commitSha, issueUpdatedAt }) {
  await Database.query(
    `INSERT INTO analyses
       (issue_id, result_json, contribution_json, commit_sha, issue_updated_at)
     VALUES (?, ?, ?, ?, ?) AS new
     ON DUPLICATE KEY UPDATE
       result_json = new.result_json, contribution_json = new.contribution_json,
       commit_sha = new.commit_sha, issue_updated_at = new.issue_updated_at,
       analyzed_at = NOW()`,
    [
      issueId,
      JSON.stringify(result),
      JSON.stringify(contribution),
      commitSha,
      issueUpdatedAt,
    ]
  );
}

// 분석하지 않은 이슈면 false
async function updateExample(issueId, isExample) {
  const { affectedRows } = await Database.query(
    'UPDATE analyses SET is_example = ? WHERE issue_id = ?',
    [isExample, issueId]
  );
  return affectedRows > 0;
}

export default { findByIssueId, save, updateExample };
