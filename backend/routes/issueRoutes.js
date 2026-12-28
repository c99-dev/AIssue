import express from 'express';
import issueController from '../controllers/issueController.js';

const router = express.Router();

router.get('/', issueController.getMyIssues);
router.get('/recent', issueController.getRecentIssues);
router.post('/:issueId/recent', issueController.saveRecentIssue);
router.patch('/:issueId/pin', issueController.updatePin);
router.post('/:repoId/:issueNumber/analyze', issueController.analyzeIssue);

export default router;
