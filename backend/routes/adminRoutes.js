import express from 'express';
import adminController from '../controllers/adminController.js';

const router = express.Router();

router.get('/ai-usage', adminController.getAiUsage);

export default router;
