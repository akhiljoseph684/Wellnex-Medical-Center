import { Router } from 'express';
import { ServiceController } from '../controllers/service.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { serviceSchema } from '../validators/service.validator.js';

const router = Router();

// Public routes
router.get('/', ServiceController.getPublicServices);

// Admin routes
export const adminServiceRouter = Router();
adminServiceRouter.use(authenticateAdmin);
adminServiceRouter.get('/', ServiceController.getAdminServices);
adminServiceRouter.post('/', validateRequest(serviceSchema), ServiceController.createService);
adminServiceRouter.put('/:id', validateRequest(serviceSchema), ServiceController.updateService);
adminServiceRouter.patch('/:id/toggle-publish', ServiceController.togglePublish);
adminServiceRouter.delete('/:id', ServiceController.deleteService);

export default router;
