import Database from '../database/database.js';

function toAnalysis(row) {
  return {
    summary: row.summary,
    solution: row.solution,
    relatedFiles: row.related_files_json,
    codeSnippets: row.code_snippets_json,
    steps: row.steps_json,
    commitSha: row.commit_sha,
    analyzedAt: row.analyzed_at,
    isExample: Boolean(row.is_example),
  };
}

// 아직 분석하지 않은 이슈면 null
async function findByIssueId(issueId) {
  const [row] = await Database.query('SELECT * FROM issue_analyses WHERE issue_id = ?', [
    issueId,
  ]);
  return row ? toAnalysis(row) : null;
}

async function save(issueId, analysis) {
  await Database.query(
    `INSERT INTO issue_analyses
       (issue_id, summary, solution, related_files_json, code_snippets_json, steps_json, commit_sha)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      issueId,
      analysis.summary,
      analysis.solution,
      JSON.stringify(analysis.relatedFiles),
      JSON.stringify(analysis.codeSnippets),
      JSON.stringify(analysis.steps),
      analysis.commitSha,
    ]
  );
}

// 분석하지 않은 이슈면 false
async function updateExample(issueId, isExample) {
  const { affectedRows } = await Database.query(
    'UPDATE issue_analyses SET is_example = ? WHERE issue_id = ?',
    [isExample, issueId]
  );
  return affectedRows > 0;
}

export default { findByIssueId, save, updateExample };
