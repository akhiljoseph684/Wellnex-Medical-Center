import { Request, Response, NextFunction } from 'express';
import { LabPackage } from '../models/LabPackage.js';
import { slugify } from '../utils/slugify.js';
import { buildPaginationMeta, escapeRegex, parsePaginationQuery } from '../utils/pagination.js';

function normalizeNumericPrice(val: unknown): number | null {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.]/g, '');
    if (!cleaned) return null;
    const parsed = parseFloat(cleaned);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

function normalizeLabPackage(pkg: any) {
  const price = normalizeNumericPrice(pkg.price) ?? 0;
  let offerPrice = normalizeNumericPrice(pkg.offerPrice);
  if (offerPrice !== null && offerPrice > price) {
    offerPrice = null;
  }
  const discountPercent =
    offerPrice !== null && price > 0 && offerPrice < price
      ? Math.round(((price - offerPrice) / price) * 100)
      : 0;

  const { displayOrder: _legacyOrder, ...rest } = pkg;
  return {
    ...rest,
    price,
    offerPrice,
    discountPercent
  };
}

export class LabPackageController {
  // Public: Get published packages with server-side pagination
  static async getPublicPackages(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        filter.$or = [{ name: regex }, { description: regex }, { tests: regex }];
      }

      const totalItems = await LabPackage.countDocuments(filter);
      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const packages = await LabPackage.find(filter)
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      res.status(200).json({
        success: true,
        count: packages.length,
        data: packages.map(normalizeLabPackage),
        pagination
      });
    } catch (error) {
      next(error);
    }
  }

  // Public: Get published package by slug
  static async getPublicPackageBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params;
      const pkg = await LabPackage.findOne({ slug, isPublished: true }).select('-displayOrder').lean();

      if (!pkg) {
        res.status(404).json({ success: false, message: 'Laboratory package not found' });
        return;
      }

      res.status(200).json({
        success: true,
        data: normalizeLabPackage(pkg)
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get packages with server-side pagination and filters
  static async getAdminPackages(req: Request, res: Response, next: NextFunction): Promise<void> {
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

      const totalItems = await LabPackage.countDocuments(filter);
      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const packages = await LabPackage.find(filter)
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      res.status(200).json({
        success: true,
        count: packages.length,
        data: packages.map(normalizeLabPackage),
        pagination
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create package
  static async createPackage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      let baseSlug = slugify(data.name);
      let uniqueSlug = baseSlug;
      let count = 1;

      while (await LabPackage.findOne({ slug: uniqueSlug })) {
        uniqueSlug = `${baseSlug}-${count}`;
        count++;
      }

      const pkg = await LabPackage.create({
        ...data,
        slug: uniqueSlug
      });

      res.status(201).json({
        success: true,
        message: 'Laboratory package created successfully',
        data: normalizeLabPackage(pkg.toObject())
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update package
  static async updatePackage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const existing = await LabPackage.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Laboratory package not found' });
        return;
      }

      if (data.name && data.name !== existing.name) {
        let baseSlug = slugify(data.name);
        let uniqueSlug = baseSlug;
        let count = 1;
        while (await LabPackage.findOne({ slug: uniqueSlug, _id: { $ne: id } })) {
          uniqueSlug = `${baseSlug}-${count}`;
          count++;
        }
        data.slug = uniqueSlug;
      }

      const updated = await LabPackage.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();

      res.status(200).json({
        success: true,
        message: 'Laboratory package updated successfully',
        data: updated ? normalizeLabPackage(updated) : updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete package
  static async deletePackage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const pkg = await LabPackage.findByIdAndDelete(id);

      if (!pkg) {
        res.status(404).json({ success: false, message: 'Laboratory package not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Laboratory package deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
