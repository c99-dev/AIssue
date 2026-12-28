import app from './app.js';
import config from './config.js';
import Database from './database/database.js';
import analysisService from './services/analysisService.js';

const server = app.listen(config.port, config.host, () => {
  console.log(`서버가 http://${config.host}:${config.port} 에서 실행 중입니다.`);
});

// 처리 중인 요청을 마친 뒤 종료한다.
function shutdown() {
  server.close(async () => {
    // 화면을 닫은 사용자의 분석은 연결이 없어도 진행 중일 수 있다.
    await analysisService.waitForRunning();
    await Database.close();
    process.exit(0);
  });
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
