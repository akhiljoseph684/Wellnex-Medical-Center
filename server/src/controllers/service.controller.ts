import { Request, Response, NextFunction } from 'express';
import { Service } from '../models/Service.js';
import { slugify } from '../utils/slugify.js';
import { buildPaginationMeta, escapeRegex, parsePaginationQuery } from '../utils/pagination.js';

export class ServiceController {
  // Public: Get published services with server-side pagination
  static async getPublicServices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = parsePaginationQuery(req.query as Record<string, unknown>, {
        defaultLimit: 12,
        maxLimit: 50
      });
      if (!parsed.ok) {
        res.status(400).json({ success: false, message: parsed.message });
        return;
      }

      const { search } = req.query;
      const filter: any = { isPublished: true };
      if (typeof search === 'string' && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ name: regex }, { description: regex }];
      }

      const totalItems = await Service.countDocuments(filter);
      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const services = await Service.find(filter)
        .select('-displayOrder')
        .sort({ createdAt: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean();

      res.status(200).json({
        success: true,
        count: services.length,
        data: services,
        pagination
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get services with server-side pagination and filters
  static async getAdminServices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = parsePaginationQuery(req.query as Record<string, unknown>, {
        defaultLimit: 12,
        maxLimit: 100
      });
      if (!parsed.ok) {
        res.status(400).json({ success: false, message: parsed.message });
        return;
      }

      const { search, isPublished } = req.query;
      const filter: any = {};

      if (search && typeof search === 'string' && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ name: regex }, { description: regex }];
      }

      if (isPublished !== undefined && isPublished !== '') {
        filter.isPublished = isPublished === 'true';
      }

      const totalItems = await Service.countDocuments(filter);
      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const services = await Service.find(filter)
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      res.status(200).json({
        success: true,
        count: services.length,
        data: services,
        pagination
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create service
  static async createService(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      let baseSlug = slugify(data.name);
      let uniqueSlug = baseSlug;
      let count = 1;

      while (await Service.findOne({ slug: uniqueSlug })) {
        uniqueSlug = `${baseSlug}-${count}`;
        count++;
      }

      const service = await Service.create({
        ...data,
        slug: uniqueSlug
      });

      res.status(201).json({
        success: true,
        message: 'Service created successfully',
        data: service
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update service
  static async updateService(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const existing = await Service.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }

      if (data.name && data.name !== existing.name) {
        let baseSlug = slugify(data.name);
        let uniqueSlug = baseSlug;
        let count = 1;
        while (await Service.findOne({ slug: uniqueSlug, _id: { $ne: id } })) {
          uniqueSlug = `${baseSlug}-${count}`;
          count++;
        }
        data.slug = uniqueSlug;
      }

      const updated = await Service.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });

      res.status(200).json({
        success: true,
        message: 'Service updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Toggle publish status
  static async togglePublish(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const service = await Service.findById(id);
      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }

      service.isPublished = !service.isPublished;
      await service.save();

      res.status(200).json({
        success: true,
        message: `Service ${service.isPublished ? 'published' : 'unpublished'}`,
        data: service
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete service
  static async deleteService(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const service = await Service.findByIdAndDelete(id);

      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Service deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
