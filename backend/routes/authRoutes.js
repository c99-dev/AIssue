import express from 'express';
import authController from '../controllers/authController.js';
import { authenticate, requireGithubToken } from '../middlewares/authenticate.js';
import { authLimit } from '../middlewares/rateLimit.js';

const router = express.Router();

router.use(authLimit);

router.get('/github/login', authController.login);
router.post('/github/callback', authController.finishLogin);
router.post('/token/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.post('/unlink', authenticate, requireGithubToken, authController.unlink);

export default router;
