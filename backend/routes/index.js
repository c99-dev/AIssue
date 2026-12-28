import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import accountRoutes from './accountRoutes.js';
import authRoutes from './authRoutes.js';
import internalRoutes from './internalRoutes.js';
import issueRoutes from './issueRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import repositoryRoutes from './repositoryRoutes.js';

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/account', authenticate, accountRoutes);
router.use('/repositories', authenticate, repositoryRoutes);
router.use('/issues', authenticate, issueRoutes);
router.use('/notifications', notificationRoutes);
// 분석 서버만 호출한다.
router.use('/internal', internalRoutes);

export default router;
