import Database from '../database/database.js';

// DB에 저장하는 이름과 API에서 쓰는 이름
const ROLES = { User: 'user', Agent: 'assistant' };

function toMessage(row) {
  return {
    messageId: row.message_id,
    role: ROLES[row.sender_type],
    content: row.content,
    sources: row.sources_json ?? [],
    createdAt: row.timestamp,
  };
}

// 최근 메시지를 오래된 순서로 돌려준다.
async function findMessages(userId, repoId, limit = 200) {
  const rows = await Database.query(
    `SELECT m.*
     FROM chat_bot_messages m
     JOIN chat_bot_conversations c ON c.conversation_id = m.conversation_id
     WHERE c.user_id = ? AND c.repo_id = ?
     ORDER BY m.message_id DESC
     LIMIT ?`,
    [userId, repoId, limit]
  );
  return rows.reverse().map(toMessage);
}

// 질문과 답변을 함께 저장한다. 대화는 사용자와 저장소마다 하나다.
async function saveExchange(userId, repoId, { question, answer, sources }) {
  await Database.transaction(async (query) => {
    // 대화가 이미 있으면 LAST_INSERT_ID로 기존 번호를 돌려받는다.
    const { insertId } = await query(
      `INSERT INTO chat_bot_conversations (user_id, repo_id) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE conversation_id = LAST_INSERT_ID(conversation_id)`,
      [userId, repoId]
    );
    await query(
      `INSERT INTO chat_bot_messages (conversation_id, sender_type, content, sources_json)
       VALUES ?`,
      [
        [
          [insertId, 'User', question, null],
          [insertId, 'Agent', answer, JSON.stringify(sources)],
        ],
      ]
    );
  });
}

async function deleteConversation(userId, repoId) {
  await Database.query(
    'DELETE FROM chat_bot_conversations WHERE user_id = ? AND repo_id = ?',
    [userId, repoId]
  );
}

export default { findMessages, saveExchange, deleteConversation };
