import express from 'express';
import chatController from '../controllers/chatController.js';
import issueController from '../controllers/issueController.js';
import repositoryController from '../controllers/repositoryController.js';
import { requireGithubToken } from '../middlewares/authenticate.js';

const router = express.Router();

router.post('/analyze', requireGithubToken, repositoryController.analyzeRepository);
router.get('/analyzing', repositoryController.getAnalyzingRepositories);
router.get('/newly-analyzed', repositoryController.getNewlyAnalyzedRepositories);
router.get('/tracked', repositoryController.getTrackedRepositories);
router.delete('/tracked/:repoId', repositoryController.removeTrackedRepository);
router.patch('/tracked/:repoId/favorite', repositoryController.updateFavorite);

router.get('/:repoId', repositoryController.getRepositoryDetails);
router.get('/:repoId/status', repositoryController.getAnalysisStatus);

router.get('/:repoId/issues', issueController.getRepositoryIssues);
router.get('/:repoId/issues/:issueNumber', issueController.getIssueDetails);
router.post('/:repoId/issues/:issueNumber/analysis', issueController.analyzeIssue);

// 대화는 사용자와 저장소마다 하나다.
router.get('/:repoId/chat', chatController.getMessages);
router.post('/:repoId/chat', chatController.ask);
router.delete('/:repoId/chat', chatController.reset);

export default router;
