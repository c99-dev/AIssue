import Database from '../database/database.js';

// 목록에는 본문을 넣지 않는다.
const LIST_COLUMNS = `
  i.issue_id, i.github_issue_number, i.title, i.author, i.state,
  i.labels_json, i.html_url, i.created_at_github, i.updated_at_github,
  r.full_name, a.analyzed_at`;

const FROM_ISSUES = `
  FROM issues i
  JOIN repositories r ON r.repo_id = i.repo_id
  LEFT JOIN analyses a ON a.issue_id = i.issue_id`;

// 사용자가 고정한 이슈인지 확인한다. 사용자 번호를 하나 바인딩한다.
const PIN_JOIN =
  'LEFT JOIN user_pinned_issues p ON p.issue_id = i.issue_id AND p.user_id = ?';

function toIssue(row) {
  return {
    issueId: row.issue_id,
    repoFullName: row.full_name,
    githubIssueNumber: row.github_issue_number,
    title: row.title,
    ...('body' in row && { body: row.body }),
    author: row.author,
    state: row.state,
    labels: row.labels_json ?? [],
    htmlUrl: row.html_url,
    analyzedAt: row.analyzed_at,
    createdAtGithub: row.created_at_github,
    updatedAtGithub: row.updated_at_github,
    ...('is_pinned' in row && { isPinned: Boolean(row.is_pinned) }),
  };
}

// 이슈를 GitHub의 지금 내용으로 저장하고 번호를 돌려준다.
async function save(repoId, issue) {
  const { insertId } = await Database.query(
    `INSERT INTO issues
       (repo_id, github_issue_id, github_issue_number, title, body, author, state,
        labels_json, html_url, created_at_github, updated_at_github)
     VALUES (?) AS new
     ON DUPLICATE KEY UPDATE
       issue_id = LAST_INSERT_ID(issue_id),
       title = new.title, body = new.body, author = new.author, state = new.state,
       labels_json = new.labels_json, html_url = new.html_url,
       updated_at_github = new.updated_at_github`,
    [
      [
        repoId,
        issue.githubIssueId,
        issue.githubIssueNumber,
        issue.title,
        issue.body,
        issue.author,
        issue.state,
        JSON.stringify(issue.labels),
        issue.htmlUrl,
        issue.createdAt,
        issue.updatedAt,
      ],
    ]
  );
  return insertId;
}

// 저장한 적이 없는 이슈면 null
async function findById(issueId, userId = null) {
  const [row] = await Database.query(
    `SELECT i.*, r.full_name, a.analyzed_at, p.issue_id IS NOT NULL AS is_pinned
     ${FROM_ISSUES} ${PIN_JOIN}
     WHERE i.issue_id = ?`,
    [userId, issueId]
  );
  return row ? toIssue(row) : null;
}

// 열어 본 이슈. 고정한 이슈를 맨 위에 둔다.
async function findRecent(userId, { limit, offset }) {
  const rows = await Database.query(
    `SELECT ${LIST_COLUMNS}, p.issue_id IS NOT NULL AS is_pinned
     ${FROM_ISSUES}
     JOIN user_recent_issues v ON v.issue_id = i.issue_id
     ${PIN_JOIN}
     WHERE v.user_id = ?
     ORDER BY is_pinned DESC, v.viewed_at DESC, i.issue_id DESC
     LIMIT ? OFFSET ?`,
    [userId, userId, limit, offset]
  );
  return rows.map(toIssue);
}

async function saveRecent(userId, issueId) {
  await Database.query(
    `INSERT INTO user_recent_issues (user_id, issue_id, viewed_at) VALUES (?, ?, NOW())
     ON DUPLICATE KEY UPDATE viewed_at = NOW()`,
    [userId, issueId]
  );
}

async function updatePin(userId, issueId, isPinned) {
  await Database.query(
    isPinned
      ? 'INSERT IGNORE INTO user_pinned_issues (user_id, issue_id) VALUES (?, ?)'
      : 'DELETE FROM user_pinned_issues WHERE user_id = ? AND issue_id = ?',
    [userId, issueId]
  );
}

async function findExamples() {
  const rows = await Database.query(
    `SELECT ${LIST_COLUMNS}, a.result_json->>'$.summary' AS summary ${FROM_ISSUES}
     WHERE a.is_example
     ORDER BY a.analyzed_at DESC, i.issue_id DESC`
  );
  return rows.map((row) => ({ ...toIssue(row), summary: row.summary }));
}

export default { save, findById, findRecent, saveRecent, updatePin, findExamples };
