import { Router } from 'express';
import { FacilityController } from '../controllers/facility.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { facilitySchema } from '../validators/facility.validator.js';

const router = Router();

// Public routes
router.get('/', FacilityController.getPublicFacilities);

// Admin routes
export const adminFacilityRouter = Router();
adminFacilityRouter.use(authenticateAdmin);
adminFacilityRouter.get('/', FacilityController.getAdminFacilities);
adminFacilityRouter.post('/', validateRequest(facilitySchema), FacilityController.createFacility);
adminFacilityRouter.put('/:id', validateRequest(facilitySchema), FacilityController.updateFacility);
adminFacilityRouter.delete('/:id', FacilityController.deleteFacility);

export default router;
