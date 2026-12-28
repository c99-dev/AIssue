import express from 'express';
import { authenticate } from '../middlewares/authMiddleware.js';
import accountRoute from './accountRoute.js';
import authRoute from './authRoute.js';
import chatbotRoute from './chatbotRoute.js';
import internalRoute from './internalRoute.js';
import issueRoute from './issueRoute.js';
import notificationRoute from './notificationRoute.js';
import repositoryRoute from './repositoryRoute.js';

const router = express.Router();

router.use('/auth', authRoute);
router.use('/account', authenticate, accountRoute);
router.use('/repositories', authenticate, repositoryRoute);
router.use('/issues', authenticate, issueRoute);
router.use('/chatbot', authenticate, chatbotRoute);
router.use('/notification', notificationRoute);
// Flask 분석 서버만 호출한다.
router.use('/internal', internalRoute);

export default router;
