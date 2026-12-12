import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';

const router = Router();
router.use(authenticateAdmin);

router.get('/', DashboardController.getStats);

export default router;
