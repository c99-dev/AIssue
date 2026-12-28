import aiServerClient from '../clients/aiServerClient.js';
import chatModel from '../models/chatModel.js';
import repositoryService from './repositoryService.js';
import usageLimitService from './usageLimitService.js';

const HISTORY_MESSAGES = 4;

const getMessages = (userId, repoId) => chatModel.findMessages(userId, repoId);

// 답변을 쓰는 대로 onEvent에 넘기고, 다 쓰면 저장한 답변을 돌려준다.
// 이전 대화는 화면이 보낸 값이 아니라 DB에서 읽어 바꿔치기할 수 없게 한다.
async function ask({ userId, repoId, question, onEvent }) {
  const repository = await repositoryService.getAnalyzedRepository(repoId);

  return usageLimitService.consume(userId, 'chat_message', async () => {
    const history = await chatModel.findMessages(userId, repoId, HISTORY_MESSAGES);
    const messages = [
      ...history.map(({ role, content }) => ({ role, content })),
      { role: 'user', content: question },
    ];
    const { answer, sources } = await aiServerClient.chat(
      repository.fullName,
      messages,
      onEvent
    );
    // 답변을 받은 뒤에 함께 저장해 답 없는 질문이 남지 않게 한다.
    await chatModel.saveExchange(userId, repoId, { question, answer, sources });
    return { answer, sources };
  });
}

const reset = (userId, repoId) => chatModel.deleteConversation(userId, repoId);

export default { getMessages, ask, reset };
