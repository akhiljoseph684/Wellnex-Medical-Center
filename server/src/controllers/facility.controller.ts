import { Request, Response, NextFunction } from 'express';
import { Facility } from '../models/Facility.js';
import { slugify } from '../utils/slugify.js';

export class FacilityController {
  // Public: Get all published facilities
  static async getPublicFacilities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const facilities = await Facility.find({ isPublished: true }).select('-displayOrder').sort({ createdAt: -1, _id: -1 });
      res.status(200).json({
        success: true,
        count: facilities.length,
        data: facilities
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get all facilities
  static async getAdminFacilities(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { search, isPublished } = req.query;
      const filter: any = {};

      if (search && typeof search === 'string') {
        filter.name = new RegExp(search, 'i');
      }

      if (isPublished !== undefined) {
        filter.isPublished = isPublished === 'true';
      }

      const facilities = await Facility.find(filter).select('-displayOrder').sort({ createdAt: -1, _id: -1 });

      res.status(200).json({
        success: true,
        count: facilities.length,
        data: facilities
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create facility
  static async createFacility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      let baseSlug = slugify(data.name);
      let uniqueSlug = baseSlug;
      let count = 1;

      while (await Facility.findOne({ slug: uniqueSlug })) {
        uniqueSlug = `${baseSlug}-${count}`;
        count++;
      }

      const facility = await Facility.create({
        ...data,
        slug: uniqueSlug
      });

      res.status(201).json({
        success: true,
        message: 'Facility created successfully',
        data: facility
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update facility
  static async updateFacility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const existing = await Facility.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Facility not found' });
        return;
      }

      if (data.name && data.name !== existing.name) {
        let baseSlug = slugify(data.name);
        let uniqueSlug = baseSlug;
        let count = 1;
        while (await Facility.findOne({ slug: uniqueSlug, _id: { $ne: id } })) {
          uniqueSlug = `${baseSlug}-${count}`;
          count++;
        }
        data.slug = uniqueSlug;
      }

      const updated = await Facility.findByIdAndUpdate(id, data, { new: true });

      res.status(200).json({
        success: true,
        message: 'Facility updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete facility
  static async deleteFacility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const facility = await Facility.findByIdAndDelete(id);

      if (!facility) {
        res.status(404).json({ success: false, message: 'Facility not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Facility deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
