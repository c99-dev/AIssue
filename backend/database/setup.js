// 데이터베이스 구조를 최신으로 맞추고 라이선스 설명을 넣는다. 배포할 때마다 실행해도 된다.
import { readdir, readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const MIGRATIONS = new URL('migrations/', import.meta.url);
const SEEDS = new URL('seeds/', import.meta.url);

// 연결에 multipleStatements 옵션이 필요하다.
export async function setupDatabase(connection) {
  const applied = await migrate(connection);
  await runFiles(connection, SEEDS, await listFiles(SEEDS));
  return applied;
}

// 아직 실행하지 않은 구조 변경을 번호 순서대로 한 번씩만 실행한다.
async function migrate(connection) {
  await connection.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name VARCHAR(255) NOT NULL PRIMARY KEY,
       applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
     )`
  );
  const [rows] = await connection.query('SELECT name FROM schema_migrations');
  const done = new Set(rows.map((row) => row.name));
  const pending = (await listFiles(MIGRATIONS)).filter((name) => !done.has(name));

  await runFiles(connection, MIGRATIONS, pending, (name) =>
    connection.query('INSERT INTO schema_migrations (name) VALUES (?)', [name])
  );
  return pending;
}

async function listFiles(directory) {
  return (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
}

async function runFiles(connection, directory, names, onDone = async () => {}) {
  for (const name of names) {
    await connection.query(await readFile(new URL(name, directory), 'utf8'));
    await onDone(name);
  }
}

if (import.meta.main) {
  const { default: config } = await import('../config.js');
  const connection = await mysql.createConnection({
    ...config.mysql,
    charset: 'utf8mb4',
    multipleStatements: true,
  });
  try {
    const applied = await setupDatabase(connection);
    console.log(
      `${config.mysql.database} 데이터베이스를 준비했습니다. 새로 적용한 변경: ${applied.join(', ') || '없음'}`
    );
  } finally {
    await connection.end();
  }
}
