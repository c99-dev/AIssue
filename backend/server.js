import app from './app.js';
import config from './config.js';
import Database from './database/database.js';
import notificationService from './services/notificationService.js';

const server = app.listen(config.port, config.host, () => {
  console.log(`서버가 http://${config.host}:${config.port} 에서 실행 중입니다.`);
});

// 처리 중인 요청을 마친 뒤 종료한다.
function shutdown() {
  notificationService.closeAll();
  server.close(async () => {
    await Database.close();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
