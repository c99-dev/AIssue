import ChatBotModel from '../models/ChatBot.js';
import Repository from '../models/Repository.js';
import FlaskService from './flaskService.js';
import { assertReady } from './issueAnalysisService.js';
import UsageService from './usageService.js';

const HISTORY_MESSAGES = 6;

// 이전 대화는 화면이 보낸 값이 아니라 DB에서 읽어 바꿔치기할 수 없게 한다.
async function ask({ userId, repoId, content }) {
  const repository = await Repository.findById(repoId);
  assertReady(repository);

  return UsageService.consume(userId, 'chat_message', async () => {
    const history = await ChatBotModel.findMessages(userId, repoId, HISTORY_MESSAGES);
    const { answer, sources } = await FlaskService.askRepository(repository.fullName, [
      ...history.map((message) => ({
        role: message.senderType === 'User' ? 'user' : 'assistant',
        content: message.content,
      })),
      { role: 'user', content },
    ]);
    // 답변을 받은 뒤에 함께 저장해 답 없는 질문이 남지 않게 한다.
    await ChatBotModel.saveExchange(userId, repoId, { content, answer, sources });
    return { answer, sources };
  });
}

export default { ask };
