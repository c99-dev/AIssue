import chatService from '../services/chatService.js';
import { parseId, parseText } from '../utils/validators.js';

const MAX_QUESTION_LENGTH = 1000;

const parseRepoId = (req) => parseId(req.params.repoId, '저장소 ID');

async function getMessages(req, res) {
  res.json({ data: await chatService.getMessages(req.user.userId, parseRepoId(req)) });
}

async function ask(req, res) {
  const answer = await chatService.ask({
    userId: req.user.userId,
    repoId: parseRepoId(req),
    question: parseText(req.body?.question, '질문', MAX_QUESTION_LENGTH),
  });
  res.json({ data: answer });
}

async function reset(req, res) {
  await chatService.reset(req.user.userId, parseRepoId(req));
  res.sendStatus(204);
}

export default { getMessages, ask, reset };
