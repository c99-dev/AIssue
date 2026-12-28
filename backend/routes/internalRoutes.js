import express from 'express';
import internalController from '../controllers/internalController.js';
import { requireInternalToken } from '../middlewares/authenticate.js';

const router = express.Router();

router.post('/analysis-complete', requireInternalToken, internalController.finishAnalysis);

export default router;
