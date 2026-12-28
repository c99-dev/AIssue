import express from 'express';
import accountController from '../controllers/accountController.js';

const router = express.Router();

router.get('/', accountController.getAccount);
router.delete('/', accountController.deleteAccount);

export default router;
