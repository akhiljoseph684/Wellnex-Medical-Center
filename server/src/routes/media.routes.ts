import { Router } from 'express';
import { MediaController } from '../controllers/media.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';

const router = Router();
router.use(authenticateAdmin);

router.get('/status', MediaController.getStatus);
router.get('/signature', MediaController.getSignature);
router.post('/delete', MediaController.deleteAsset);

export default router;
