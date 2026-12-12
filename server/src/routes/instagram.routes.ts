import { Router } from 'express';
import { InstagramController } from '../controllers/instagram.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { instagramReelSchema } from '../validators/instagram.validator.js';

const router = Router();

// Public routes
router.get('/', InstagramController.getPublicReels);

// Admin routes
export const adminInstagramRouter = Router();
adminInstagramRouter.use(authenticateAdmin);
adminInstagramRouter.get('/', InstagramController.getAdminReels);
adminInstagramRouter.post('/', validateRequest(instagramReelSchema), InstagramController.createReel);
adminInstagramRouter.put('/:id', validateRequest(instagramReelSchema), InstagramController.updateReel);
adminInstagramRouter.delete('/:id', InstagramController.deleteReel);

export default router;
