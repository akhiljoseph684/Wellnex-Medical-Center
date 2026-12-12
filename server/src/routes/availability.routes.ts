import { Router } from 'express';
import { AvailabilityController } from '../controllers/availability.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { availabilitySchema } from '../validators/availability.validator.js';

const router = Router();
router.use(authenticateAdmin);

router.get('/', AvailabilityController.getAdminAvailability);
router.put('/:id', validateRequest(availabilitySchema), AvailabilityController.updateAvailability);
router.delete('/:id', AvailabilityController.deleteAvailability);

export default router;
