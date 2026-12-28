import express from 'express';
import notificationController from '../controllers/notificationController.js';
import { authenticate, authenticateByCookie } from '../middlewares/authenticate.js';

const router = express.Router();

router.get('/stream', authenticateByCookie, notificationController.openStream);
router.get('/email', authenticate, notificationController.getEmailSetting);
router.put('/email', authenticate, notificationController.updateEmailSetting);

export default router;
