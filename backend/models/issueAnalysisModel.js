import Database from '../database/database.js';

function toAnalysis(row) {
  return {
    summary: row.summary,
    solution: row.solution,
    relatedFiles: row.related_files_json,
    codeSnippets: row.code_snippets_json,
    commitSha: row.commit_sha,
    analyzedAt: row.analyzed_at,
  };
}

// 아직 분석하지 않은 이슈면 null
async function findByIssueId(issueId) {
  const [row] = await Database.query('SELECT * FROM issue_analyses WHERE issue_id = ?', [
    issueId,
  ]);
  return row ? toAnalysis(row) : null;
}

async function save(issueId, { summary, solution, relatedFiles, codeSnippets, commitSha }) {
  await Database.query(
    `INSERT INTO issue_analyses
       (issue_id, summary, solution, related_files_json, code_snippets_json, commit_sha)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      issueId,
      summary,
      solution,
      JSON.stringify(relatedFiles),
      JSON.stringify(codeSnippets),
      commitSha,
    ]
  );
}

export default { findByIssueId, save };
