import mysql from 'mysql2/promise';
import config from '../config.js';

// 시간은 모두 UTC로 저장하고 읽는다. 현지 시간 표시는 화면에서 한다.
const pool = mysql.createPool({
  ...config.mysql,
  charset: 'utf8mb4',
  timezone: 'Z',
  connectionLimit: 10,
  waitForConnections: true,
});
pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

async function query(sql, params) {
  const [result] = await pool.query(sql, params);
  return result;
}

// 작업 도중 실패하면 앞의 변경까지 되돌린다.
async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(async (sql, params) => {
      const [rows] = await connection.query(sql, params);
      return rows;
    });
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function close() {
  await pool.end();
}

export default { query, transaction, close };
