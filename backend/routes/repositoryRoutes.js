import express from 'express';
import repositoryController from '../controllers/repositoryController.js';
import { requireGithubToken } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post('/analyze', requireGithubToken, repositoryController.analyzeRepository);
router.get('/analyzing', repositoryController.getAnalyzingRepositories);
router.get('/recently-analyzed', repositoryController.getRecentlyAnalyzedRepositories);
router.get('/tracked', repositoryController.getTrackedRepositories);
router.delete('/tracked/:repoId', repositoryController.removeTrackedRepository);

router.get('/:repoId/status', repositoryController.getAnalysisStatus);
router.get('/:repoId/details', repositoryController.getRepositoryDetails);
router.patch('/:repoId/favorite', repositoryController.updateFavoriteStatus);
router.get('/:repoId/issues', repositoryController.getRepositoryIssues);
router.get('/:repoId/issues/:issueNumber', repositoryController.getRepositoryIssueDetail);

export default router;
