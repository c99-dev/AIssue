// 사용자의 평생 AI 사용 한도를 초기화한다.
// 실행: npm run usage:reset -- <GitHub 사용자 이름>
import Database from '../database/database.js';
import usageCountModel from '../models/usageCountModel.js';
import userModel from '../models/userModel.js';

const username = process.argv[2];
try {
  const user = username && (await userModel.findByUsername(username));
  if (user) {
    await usageCountModel.reset(user.githubId);
    console.log(`${user.username}의 사용 횟수를 초기화했습니다.`);
  } else {
    console.error('로그인한 적이 있는 GitHub 사용자 이름을 입력하세요.');
    process.exitCode = 1;
  }
} finally {
  await Database.close();
}
