import express from 'express';
import adminController from '../controllers/adminController.js';
import exampleController from '../controllers/exampleController.js';

const router = express.Router();

router.get('/ai-usage', adminController.getAiUsage);
router.patch('/examples/:issueId', exampleController.updateExample);

export default router;
