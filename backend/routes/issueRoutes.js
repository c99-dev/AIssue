import express from 'express';
import issueController from '../controllers/issueController.js';
import { requireGithubToken } from '../middlewares/authenticate.js';

const router = express.Router();

router.get('/recent', issueController.getRecentIssues);
router.patch('/:issueId/pin', issueController.updatePin);
router.post('/:issueId/analysis', requireGithubToken, issueController.analyze);

// 대화는 사용자와 이슈마다 하나다.
router.get('/:issueId/chat', issueController.getMessages);
router.post('/:issueId/chat', issueController.ask);
router.delete('/:issueId/chat', issueController.resetChat);

export default router;
