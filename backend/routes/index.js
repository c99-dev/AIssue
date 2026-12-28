import express from 'express';
import { authenticate, requireOwner } from '../middlewares/authenticate.js';
import accountRoutes from './accountRoutes.js';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import exampleRoutes from './exampleRoutes.js';
import issueRoutes from './issueRoutes.js';
import repositoryRoutes from './repositoryRoutes.js';

const router = express.Router();

router.use('/auth', authRoutes);
// 로그인하지 않아도 볼 수 있다.
router.use('/examples', exampleRoutes);
router.use('/account', authenticate, accountRoutes);
router.use('/repositories', authenticate, repositoryRoutes);
router.use('/issues', authenticate, issueRoutes);
router.use('/admin', authenticate, requireOwner, adminRoutes);

export default router;
