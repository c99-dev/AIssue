import express from 'express';
import internalController from '../controllers/internalController.js';
import { requireInternalToken } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.post(
  '/analysis-complete',
  requireInternalToken,
  internalController.handleAnalysisComplete
);

export default router;
