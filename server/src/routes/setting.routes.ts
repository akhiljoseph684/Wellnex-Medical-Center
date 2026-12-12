import { Router } from 'express';
import { SettingController } from '../controllers/setting.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { settingSchema } from '../validators/setting.validator.js';

const router = Router();

// Public routes
router.get('/', SettingController.getPublicSettings);

// Admin routes
export const adminSettingRouter = Router();
adminSettingRouter.use(authenticateAdmin);
adminSettingRouter.get('/', SettingController.getAdminSettings);
adminSettingRouter.put('/', validateRequest(settingSchema), SettingController.updateSettings);
adminSettingRouter.patch('/:section', SettingController.updateSettingsSection);

export default router;
