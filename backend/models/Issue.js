import Database from '../database/database.js';

const EXCERPT_LENGTH = 300;

// 목록에서는 본문 전체를 보내지 않고 앞부분만 보낸다.
const LIST_COLUMNS = `
  i.issue_id, i.repo_id, i.github_issue_number, i.title, LEFT(i.body, ${EXCERPT_LENGTH}) AS body,
  i.author, i.state, i.labels_json, i.html_url, i.analyzed_at, i.analyzed_commit_sha,
  i.created_at_github, i.updated_at_github, r.full_name`;

function toIssue(row) {
  return {
    issueId: row.issue_id,
    repoId: row.repo_id,
    repoName: row.full_name.split('/')[1],
    repoFullName: row.full_name,
    githubIssueNumber: row.github_issue_number,
    title: row.title,
    body: row.body,
    author: row.author,
    state: row.state,
    labels: row.labels_json ?? [],
    htmlUrl: row.html_url,
    analyzedAt: row.analyzed_at,
    analyzedCommitSha: row.analyzed_commit_sha,
    createdAtGithub: row.created_at_github,
    updatedAtGithub: row.updated_at_github,
    ...(row.viewed_at && { viewedAt: row.viewed_at }),
    ...('is_pinned' in row && { isPinned: Boolean(row.is_pinned) }),
  };
}

// 고정한 이슈를 목록 맨 위에 둔다. 사용자 번호를 하나 바인딩한다.
const PIN_JOIN =
  'LEFT JOIN user_pinned_issues p ON p.issue_id = i.issue_id AND p.user_id = ?';

function searchFilter(search) {
  if (!search) return { sql: '', params: [] };
  // LIKE에서 특별한 뜻이 있는 문자를 그대로 찾게 한다.
  const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
  return {
    sql: ' AND (i.title LIKE ? OR i.body LIKE ? OR r.full_name LIKE ?)',
    params: [pattern, pattern, pattern],
  };
}

async function findByRepository(repoId, state) {
  const rows = await Database.query(
    `SELECT ${LIST_COLUMNS}
     FROM issues i JOIN repositories r ON r.repo_id = i.repo_id
     WHERE i.repo_id = ? ${state ? 'AND i.state = ?' : ''}
     ORDER BY i.created_at_github DESC`,
    state ? [repoId, state] : [repoId]
  );
  return rows.map(toIssue);
}

// 사용자가 추적하는 모든 저장소의 이슈
async function findByUser(userId, { state, search, limit, offset }) {
  const filter = searchFilter(search);
  const rows = await Database.query(
    `SELECT ${LIST_COLUMNS}, p.issue_id IS NOT NULL AS is_pinned
     FROM user_tracked_repositories t
     JOIN repositories r ON r.repo_id = t.repo_id
     JOIN issues i ON i.repo_id = r.repo_id
     ${PIN_JOIN}
     WHERE t.user_id = ? ${state ? 'AND i.state = ?' : ''}${filter.sql}
     ORDER BY is_pinned DESC, i.created_at_github DESC, i.issue_id DESC
     LIMIT ? OFFSET ?`,
    [userId, userId, ...(state ? [state] : []), ...filter.params, limit, offset]
  );
  return rows.map(toIssue);
}

async function findRecent(userId, { search, limit, offset }) {
  const filter = searchFilter(search);
  const rows = await Database.query(
    `SELECT ${LIST_COLUMNS}, v.viewed_at, p.issue_id IS NOT NULL AS is_pinned
     FROM user_recent_issues v
     JOIN issues i ON i.issue_id = v.issue_id
     JOIN repositories r ON r.repo_id = i.repo_id
     ${PIN_JOIN}
     WHERE v.user_id = ?${filter.sql}
     ORDER BY is_pinned DESC, v.viewed_at DESC, i.issue_id DESC
     LIMIT ? OFFSET ?`,
    [userId, userId, ...filter.params, limit, offset]
  );
  return rows.map(toIssue);
}

async function saveRecent(userId, issueId) {
  // 없는 이슈 번호면 아무 행도 넣지 않는다.
  const { affectedRows } = await Database.query(
    `INSERT INTO user_recent_issues (user_id, issue_id, viewed_at)
     SELECT ?, issue_id, NOW() FROM issues WHERE issue_id = ?
     ON DUPLICATE KEY UPDATE viewed_at = NOW()`,
    [userId, issueId]
  );
  return affectedRows > 0;
}

// 없는 이슈 번호면 false
async function updatePin(userId, issueId, isPinned) {
  const [issue] = await Database.query('SELECT 1 FROM issues WHERE issue_id = ?', [
    issueId,
  ]);
  if (!issue) return false;
  await Database.query(
    isPinned
      ? 'INSERT IGNORE INTO user_pinned_issues (user_id, issue_id) VALUES (?, ?)'
      : 'DELETE FROM user_pinned_issues WHERE user_id = ? AND issue_id = ?',
    [userId, issueId]
  );
  return true;
}

async function findByNumber(repoId, issueNumber) {
  const [row] = await Database.query(
    `SELECT i.*, r.full_name
     FROM issues i JOIN repositories r ON r.repo_id = i.repo_id
     WHERE i.repo_id = ? AND i.github_issue_number = ?`,
    [repoId, issueNumber]
  );
  if (!row) return null;
  return {
    ...toIssue(row),
    summary: row.summary_gpt,
    suggestion: row.solution_suggestion_gpt,
  };
}

// 열린 이슈를 저장한다. 전체를 받았으면 목록에 없는 이슈는 닫힌 것으로 바꾼다.
async function syncOpenIssues(repoId, issues, isComplete) {
  await Database.transaction(async (query) => {
    if (isComplete) {
      await query(
        "UPDATE issues SET state = 'closed' WHERE repo_id = ? AND state = 'open'",
        [repoId]
      );
    }
    if (issues.length === 0) return;
    await query(
      `INSERT INTO issues
         (repo_id, github_issue_id, github_issue_number, title, body, author, state,
          labels_json, html_url, created_at_github, updated_at_github)
       VALUES ?
       ON DUPLICATE KEY UPDATE
         title = VALUES(title), body = VALUES(body), author = VALUES(author),
         state = VALUES(state), labels_json = VALUES(labels_json),
         updated_at_github = VALUES(updated_at_github)`,
      [
        issues.map((issue) => [
          repoId,
          issue.id,
          issue.number,
          issue.title,
          issue.body ?? '',
          issue.user?.login ?? null,
          issue.state,
          JSON.stringify(
            issue.labels.map(({ name, color }) => ({ name, color: `#${color}` }))
          ),
          issue.html_url,
          new Date(issue.created_at),
          new Date(issue.updated_at),
        ]),
      ]
    );
  });
}

// 요약과 관련 코드를 함께 저장한다. 도중에 실패하면 분석하지 않은 상태로 남는다.
async function saveAnalysis(issueId, result) {
  const files = result.relatedFiles.map((file) => [
    issueId, 'file', file.path, file.githubUrl, null, null, null, file.relevance, null,
  ]);
  const snippets = result.codeSnippets.map((snippet) => [
    issueId,
    'snippet',
    snippet.file,
    snippet.githubUrl,
    snippet.startLine,
    snippet.endLine,
    snippet.code,
    snippet.relevance,
    snippet.explanation,
  ]);

  await Database.transaction(async (query) => {
    await query('DELETE FROM recommended_code_snippets WHERE issue_id = ?', [issueId]);
    if (files.length + snippets.length > 0) {
      await query(
        `INSERT INTO recommended_code_snippets
           (issue_id, type, file_path, github_url, start_line, end_line, code_snippet,
            relevance_score, explanation_gpt)
         VALUES ?`,
        [[...files, ...snippets]]
      );
    }
    await query(
      `UPDATE issues
       SET summary_gpt = ?, solution_suggestion_gpt = ?, analyzed_commit_sha = ?, analyzed_at = NOW()
       WHERE issue_id = ?`,
      [result.summary, result.solutionSuggestion, result.commitSha, issueId]
    );
  });
}

// 저장된 분석 결과. 아직 분석하지 않았으면 null
async function findAnalysis(issue) {
  if (!issue.analyzedAt) return null;
  // 분석 서버가 정한 순서를 저장한 번호로 유지한다.
  const rows = await Database.query(
    'SELECT * FROM recommended_code_snippets WHERE issue_id = ? ORDER BY recommendation_id',
    [issue.issueId]
  );
  const relevance = (row) => Number(row.relevance_score);
  return {
    summary: issue.summary,
    suggestion: issue.suggestion,
    commitSha: issue.analyzedCommitSha,
    analyzedAt: issue.analyzedAt,
    relatedFiles: rows
      .filter((row) => row.type === 'file')
      .map((row) => ({
        path: row.file_path,
        githubUrl: row.github_url,
        relevance: relevance(row),
      })),
    codeSnippets: rows
      .filter((row) => row.type === 'snippet')
      .map((row) => ({
        file: row.file_path,
        githubUrl: row.github_url,
        startLine: row.start_line,
        endLine: row.end_line,
        code: row.code_snippet,
        relevance: relevance(row),
        explanation: row.explanation_gpt,
      })),
  };
}

export default {
  findByRepository,
  findByUser,
  findRecent,
  saveRecent,
  updatePin,
  findByNumber,
  syncOpenIssues,
  saveAnalysis,
  findAnalysis,
};
