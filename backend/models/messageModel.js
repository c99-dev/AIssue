// 이슈를 분석한 뒤 주고받은 질문과 답변. 대화는 사용자와 이슈마다 하나다.
import Database from '../database/database.js';

function toMessage(row) {
  return {
    messageId: row.message_id,
    role: row.role,
    content: row.content,
    sources: row.sources_json ?? [],
    createdAt: row.created_at,
  };
}

// 최근 메시지를 오래된 순서로 돌려준다.
async function find(userId, issueId, limit = 200) {
  const rows = await Database.query(
    `SELECT * FROM issue_messages WHERE user_id = ? AND issue_id = ?
     ORDER BY message_id DESC LIMIT ?`,
    [userId, issueId, limit]
  );
  return rows.reverse().map(toMessage);
}

async function saveExchange(userId, issueId, { question, answer, sources }) {
  await Database.query(
    'INSERT INTO issue_messages (user_id, issue_id, role, content, sources_json) VALUES ?',
    [
      [
        [userId, issueId, 'user', question, null],
        [userId, issueId, 'assistant', answer, JSON.stringify(sources)],
      ],
    ]
  );
}

async function remove(userId, issueId) {
  await Database.query('DELETE FROM issue_messages WHERE user_id = ? AND issue_id = ?', [
    userId,
    issueId,
  ]);
}

export default { find, saveExchange, remove };
