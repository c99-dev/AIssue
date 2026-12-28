import express from 'express';
import chatBotController from '../controllers/chatBotController.js';

const router = express.Router();

// 대화는 로그인한 사용자와 저장소마다 하나다.
router.get('/messages', chatBotController.getMessages);
router.post('/messages', chatBotController.askQuestion);
router.delete('/messages', chatBotController.deleteConversation);

export default router;
