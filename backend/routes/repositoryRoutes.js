import express from 'express';
import issueController from '../controllers/issueController.js';
import repositoryController from '../controllers/repositoryController.js';
import { requireGithubToken } from '../middlewares/authenticate.js';

// GitHub과 같은 주소로 저장소와 이슈를 연다.
const router = express.Router();

router.use(requireGithubToken);

router.get('/:owner/:name', repositoryController.getRepository);
router.get('/:owner/:name/issues', repositoryController.getAvailableIssues);
router.get('/:owner/:name/issues/:issueNumber', issueController.openIssue);

export default router;
