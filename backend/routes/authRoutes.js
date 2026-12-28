import express from 'express';
import authController from '../controllers/authController.js';
import { authenticate, requireGithubToken } from '../middlewares/authMiddleware.js';
import { authLimit } from '../middlewares/rateLimit.js';

const router = express.Router();

router.use(authLimit);

router.get('/github/login', authController.login);
router.post('/github/callback', authController.callback);
router.post('/token/refresh', authController.refreshAccessToken);
router.post('/logout', authController.logout);
router.post('/unlink', authenticate, requireGithubToken, authController.unlink);
router.delete('/delete', authenticate, authController.deleteAccount);

export default router;
