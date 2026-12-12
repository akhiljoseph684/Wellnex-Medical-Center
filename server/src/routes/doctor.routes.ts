import { Router } from 'express';
import { DoctorController } from '../controllers/doctor.controller.js';
import { AvailabilityController } from '../controllers/availability.controller.js';
import { authenticateAdmin } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { doctorSchema } from '../validators/doctor.validator.js';
import { availabilitySchema } from '../validators/availability.validator.js';

const router = Router();

// Public routes
router.get('/', DoctorController.getPublicDoctors);
router.get('/:slug', DoctorController.getPublicDoctorBySlug);
router.get('/:doctorId/availability', AvailabilityController.getDoctorStatus);

// Admin routes (prefixed or mounted under admin)
export const adminDoctorRouter = Router();
adminDoctorRouter.use(authenticateAdmin);
adminDoctorRouter.get('/', DoctorController.getAdminDoctors);
adminDoctorRouter.get('/:id', DoctorController.getDoctorById);
adminDoctorRouter.post('/', validateRequest(doctorSchema), DoctorController.createDoctor);
adminDoctorRouter.put('/:id', validateRequest(doctorSchema), DoctorController.updateDoctor);
adminDoctorRouter.delete('/:id', DoctorController.deleteDoctor);
adminDoctorRouter.post('/:id/availability', validateRequest(availabilitySchema), AvailabilityController.createAvailability);

export default router;
