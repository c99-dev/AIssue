import aiServerClient from '../clients/aiServerClient.js';
import analysisModel from '../models/analysisModel.js';
import issueModel from '../models/issueModel.js';
import messageModel from '../models/messageModel.js';
import { AppError } from '../utils/errors.js';
import usageLimitService from './usageLimitService.js';
import userService from './userService.js';

const HISTORY_MESSAGES = 4;

const getMessages = (userId, issueId) => messageModel.find(userId, issueId);

// 답변을 쓰는 대로 onEvent에 넘기고, 다 쓰면 저장한 답변을 돌려준다.
// 이전 대화는 화면이 보낸 값이 아니라 DB에서 읽어 바꿔치기할 수 없게 한다.
async function ask({ userId, issueId, question, onEvent }) {
  const [user, issue, analysis] = await Promise.all([
    userService.getUser(userId),
    issueModel.findById(issueId),
    analysisModel.findByIssueId(issueId),
  ]);
  if (!analysis) {
    throw new AppError(409, 'ANALYSIS_REQUIRED', '이슈를 분석한 뒤에 질문할 수 있습니다.');
  }

  return usageLimitService.consume(user, 'chat_message', async () => {
    const history = await messageModel.find(userId, issueId, HISTORY_MESSAGES);
    const { answer, sources } = await aiServerClient.chat(
      issue.repoFullName,
      {
        issue,
        analysis,
        messages: [
          ...history.map(({ role, content }) => ({ role, content })),
          { role: 'user', content: question },
        ],
      },
      onEvent
    );
    // 답변을 받은 뒤에 함께 저장해 답 없는 질문이 남지 않게 한다.
    await messageModel.saveExchange(userId, issueId, { question, answer, sources });
    return { answer, sources };
  });
}

const reset = (userId, issueId) => messageModel.remove(userId, issueId);

export default { getMessages, ask, reset };
