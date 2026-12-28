import aiServerClient from '../clients/aiServerClient.js';
import { parseDays } from '../utils/validators.js';

// 최근 며칠 동안의 AI 호출 횟수, 토큰, 비용
async function getAiUsage(req, res) {
  res.json({ data: await aiServerClient.getUsage(parseDays(req.query.days)) });
}

export default { getAiUsage };
