import { Router } from 'express';
import { LabPackageController } from '../controllers/labPackage.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { labPackageSchema } from '../validators/labPackage.validator.js';

const router = Router();

// Public routes
router.get('/', LabPackageController.getPublicPackages);
router.get('/:slug', LabPackageController.getPublicPackageBySlug);

// Admin routes
export const adminLabPackageRouter = Router();
adminLabPackageRouter.use(authenticateAdmin);
adminLabPackageRouter.get('/', LabPackageController.getAdminPackages);
adminLabPackageRouter.post('/', validateRequest(labPackageSchema), LabPackageController.createPackage);
adminLabPackageRouter.put('/:id', validateRequest(labPackageSchema), LabPackageController.updatePackage);
adminLabPackageRouter.delete('/:id', LabPackageController.deletePackage);

export default router;
