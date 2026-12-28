import ChatBotModel from '../models/ChatBot.js';
import ChatService from '../services/chatService.js';
import { parseId, parseText } from '../utils/validators.js';

const MAX_QUESTION_LENGTH = 1000;

async function getMessages(req, res) {
  const messages = await ChatBotModel.findMessages(
    req.user.userId,
    parseId(req.query.repoId, '저장소 ID')
  );
  res.json({ success: true, messages });
}

async function askQuestion(req, res) {
  const result = await ChatService.ask({
    userId: req.user.userId,
    repoId: parseId(req.body?.repoId, '저장소 ID'),
    content: parseText(req.body?.content, '질문', MAX_QUESTION_LENGTH),
  });
  res.json({ success: true, ...result });
}

async function deleteConversation(req, res) {
  await ChatBotModel.deleteConversation(
    req.user.userId,
    parseId(req.query.repoId, '저장소 ID')
  );
  res.json({ success: true });
}

export default { getMessages, askQuestion, deleteConversation };
