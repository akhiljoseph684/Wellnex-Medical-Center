import { Request, Response, NextFunction } from 'express';
import { Doctor } from '../models/Doctor.js';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { LabPackage } from '../models/LabPackage.js';
import { Service } from '../models/Service.js';
import { InstagramReel } from '../models/InstagramReel.js';
import { getTodayDateStringIST } from '../utils/timezone.js';

export class DashboardController {
  static async getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const today = getTodayDateStringIST();

      const [
        totalDoctors,
        publishedDoctors,
        totalLabPackages,
        publishedLabPackages,
        totalServices,
        publishedServices,
        totalInstagramReels,
        publishedInstagramReels,
        onLeaveTodayCount
      ] = await Promise.all([
        Doctor.countDocuments(),
        Doctor.countDocuments({ isPublished: true }),
        LabPackage.countDocuments(),
        LabPackage.countDocuments({ isPublished: true }),
        Service.countDocuments(),
        Service.countDocuments({ isPublished: true }),
        InstagramReel.countDocuments(),
        InstagramReel.countDocuments({ isPublished: true }),
        DoctorAvailability.countDocuments({
          startDate: { $lte: today },
          endDate: { $gte: today },
          status: { $in: ['ON_LEAVE', 'UNAVAILABLE', 'HALF_DAY'] }
        })
      ]);

      res.status(200).json({
        success: true,
        data: {
          doctors: {
            total: totalDoctors,
            published: publishedDoctors,
            unpublished: totalDoctors - publishedDoctors,
            onLeaveToday: onLeaveTodayCount
          },
          labPackages: {
            total: totalLabPackages,
            published: publishedLabPackages
          },
          services: {
            total: totalServices,
            published: publishedServices
          },
          instagramReels: {
            total: totalInstagramReels,
            published: publishedInstagramReels
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }
}
