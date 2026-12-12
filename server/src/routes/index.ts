import { Router, Request, Response } from 'express';
import authRoutes from './auth.routes.js';
import doctorRoutes, { adminDoctorRouter } from './doctor.routes.js';
import availabilityRoutes from './availability.routes.js';
import labPackageRoutes, { adminLabPackageRouter } from './labPackage.routes.js';
import facilityRoutes, { adminFacilityRouter } from './facility.routes.js';
import serviceRoutes, { adminServiceRouter } from './service.routes.js';
import instagramRoutes, { adminInstagramRouter } from './instagram.routes.js';
import settingRoutes, { adminSettingRouter } from './setting.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import mediaRoutes from './media.routes.js';

const router = Router();

// Health Check
router.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Public API Routes
router.use('/doctors', doctorRoutes);
router.use('/lab-packages', labPackageRoutes);
router.use('/facilities', facilityRoutes);
router.use('/services', serviceRoutes);
router.use('/instagram-reels', instagramRoutes);
router.use('/settings', settingRoutes);

// Admin API Routes
router.use('/admin/auth', authRoutes);
router.use('/admin/dashboard', dashboardRoutes);
router.use('/admin/doctors', adminDoctorRouter);
router.use('/admin/availability', availabilityRoutes);
router.use('/admin/lab-packages', adminLabPackageRouter);
router.use('/admin/facilities', adminFacilityRouter);
router.use('/admin/services', adminServiceRouter);
router.use('/admin/instagram-reels', adminInstagramRouter);
router.use('/admin/settings', adminSettingRouter);
router.use('/admin/media', mediaRoutes);

export default router;
