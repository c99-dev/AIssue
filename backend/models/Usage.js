import Database from '../database/database.js';

const toDate = (date) => date.toISOString().slice(0, 10);

// 한도를 확인하고 사용량을 1 올린다. 사용자 행을 잠가 동시에 보낸 요청을 차례로 처리한다.
async function increase(githubId, kind, assertAllowed) {
  await Database.transaction(async (query) => {
    await query('SELECT user_id FROM users WHERE github_user_id = ? FOR UPDATE', [
      githubId,
    ]);
    const [usage] = await query(
      `SELECT
         COALESCE(SUM(IF(github_user_id = ?, used_count, 0)), 0) AS lifetime,
         COALESCE(SUM(IF(usage_date = UTC_DATE(), used_count, 0)), 0) AS daily
       FROM usage_counts
       WHERE kind = ? AND (github_user_id = ? OR usage_date = UTC_DATE())`,
      [githubId, kind, githubId]
    );
    assertAllowed({ lifetime: Number(usage.lifetime), daily: Number(usage.daily) });
    await query(
      `INSERT INTO usage_counts (github_user_id, kind, usage_date, used_count)
       VALUES (?, ?, UTC_DATE(), 1)
       ON DUPLICATE KEY UPDATE used_count = used_count + 1`,
      [githubId, kind]
    );
  });
}

async function decrease(githubId, kind, usedAt) {
  await Database.query(
    `UPDATE usage_counts SET used_count = used_count - 1
     WHERE github_user_id = ? AND kind = ? AND usage_date = ? AND used_count > 0`,
    [githubId, kind, toDate(usedAt)]
  );
}

// 지금까지 쓴 횟수를 { 종류: 횟수 }로 돌려준다.
async function findLifetime(githubId) {
  const rows = await Database.query(
    `SELECT kind, SUM(used_count) AS used FROM usage_counts
     WHERE github_user_id = ? GROUP BY kind`,
    [githubId]
  );
  return Object.fromEntries(rows.map((row) => [row.kind, Number(row.used)]));
}

async function reset(githubId) {
  await Database.query('DELETE FROM usage_counts WHERE github_user_id = ?', [githubId]);
}

export default { increase, decrease, findLifetime, reset };
