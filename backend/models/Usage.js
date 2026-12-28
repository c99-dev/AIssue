import Database from '../database/database.js';

const toDate = (date) => date.toISOString().slice(0, 10);

// Pro 기간이 지나면 별도 작업 없이 무료 플랜으로 계산한다.
const IS_PRO = '(is_pro_plan AND pro_plan_expires_at > NOW())';

// 한도를 확인하고 사용량을 1 올린다. 사용자 행을 잠가 동시에 보낸 요청을 차례로 처리한다.
async function increase(userId, kind, assertAllowed) {
  await Database.transaction(async (query) => {
    const [user] = await query(
      `SELECT ${IS_PRO} AS is_pro FROM users WHERE user_id = ? FOR UPDATE`,
      [userId]
    );
    const [usage] = await query(
      `SELECT
         COALESCE(SUM(IF(user_id = ? AND usage_date = UTC_DATE(), used_count, 0)), 0) AS daily,
         COALESCE(SUM(IF(user_id = ?, used_count, 0)), 0) AS monthly,
         COALESCE(SUM(IF(usage_date = UTC_DATE(), used_count, 0)), 0) AS total
       FROM ai_usage
       WHERE kind = ? AND usage_date >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')`,
      [userId, userId, kind]
    );
    assertAllowed({
      isProPlan: Boolean(user?.is_pro),
      daily: Number(usage.daily),
      monthly: Number(usage.monthly),
      total: Number(usage.total),
    });
    await query(
      `INSERT INTO ai_usage (user_id, usage_date, kind, used_count)
       VALUES (?, UTC_DATE(), ?, 1)
       ON DUPLICATE KEY UPDATE used_count = used_count + 1`,
      [userId, kind]
    );
  });
}

async function decrease(userId, kind, usedAt) {
  await Database.query(
    `UPDATE ai_usage SET used_count = used_count - 1
     WHERE user_id = ? AND usage_date = ? AND kind = ? AND used_count > 0`,
    [userId, toDate(usedAt), kind]
  );
}

async function findSummary(userId) {
  const [user] = await Database.query(
    `SELECT ${IS_PRO} AS is_pro FROM users WHERE user_id = ?`,
    [userId]
  );
  const rows = await Database.query(
    `SELECT kind,
       SUM(used_count) AS monthly,
       SUM(IF(usage_date = UTC_DATE(), used_count, 0)) AS daily
     FROM ai_usage
     WHERE user_id = ? AND usage_date >= DATE_FORMAT(UTC_DATE(), '%Y-%m-01')
     GROUP BY kind`,
    [userId]
  );
  const pick = (name) =>
    Object.fromEntries(rows.map((row) => [row.kind, Number(row[name])]));
  return {
    isProPlan: Boolean(user?.is_pro),
    daily: pick('daily'),
    monthly: pick('monthly'),
  };
}

export default { increase, decrease, findSummary };
