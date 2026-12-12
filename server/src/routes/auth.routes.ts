import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import {
  loginSchema,
  updateProfileSchema,
  changePasswordSchema
} from '../validators/auth.validator.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { authLimiter } from '../middleware/rateLimiter.middleware.js';

const router = Router();

router.post('/login', authLimiter, validateRequest(loginSchema), AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);
router.get('/me', authenticateAdmin, AuthController.getCurrentAdmin);
router.put('/profile', authenticateAdmin, validateRequest(updateProfileSchema), AuthController.updateProfile);
router.put('/change-password', authenticateAdmin, validateRequest(changePasswordSchema), AuthController.changePassword);
router.put('/password', authenticateAdmin, validateRequest(changePasswordSchema), AuthController.changePassword);

export default router;
