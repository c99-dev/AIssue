// 데이터베이스에 테이블과 라이선스 설명을 넣는다. 배포할 때마다 실행해도 된다.
import { readFile } from 'node:fs/promises';
import mysql from 'mysql2/promise';

const FILES = ['schema.sql', 'licenseData.sql'];

// 연결에 multipleStatements 옵션이 필요하다.
export async function createTables(connection) {
  for (const name of FILES) {
    const sql = await readFile(new URL(name, import.meta.url), 'utf8');
    await connection.query(sql);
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
    await createTables(connection);
    console.log(`${config.mysql.database} 데이터베이스를 준비했습니다.`);
  } finally {
    await connection.end();
  }
}
