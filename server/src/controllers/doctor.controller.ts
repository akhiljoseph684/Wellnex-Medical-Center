import { Request, Response, NextFunction } from 'express';
import { Doctor } from '../models/Doctor.js';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { AvailabilityService } from '../services/availability.service.js';
import { slugify } from '../utils/slugify.js';
import { migrateLegacyDoctorSchedule } from '../utils/schedule.js';
import { buildPaginationMeta, escapeRegex, parsePaginationQuery } from '../utils/pagination.js';

function normalizeDoctorDoc(docObj: any) {
  if (typeof docObj.consultationSchedule === 'string' || !docObj.consultationSchedule?.monday) {
    const { schedule } = migrateLegacyDoctorSchedule(docObj.consultationSchedule);
    docObj.consultationSchedule = schedule;
  }
  if ('displayOrder' in docObj) {
    delete docObj.displayOrder;
  }
  return docObj;
}

export class DoctorController {
  // Public: Get published doctors with server-side pagination, filtering & dynamic availability
  static async getPublicDoctors(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const parsed = parsePaginationQuery(req.query as Record<string, unknown>, {
        defaultLimit: 12,
        maxLimit: 50
      });
      if (!parsed.ok) {
        res.status(400).json({ success: false, message: parsed.message });
        return;
      }

      const { date, search, specialization } = req.query;
      const filter: any = { isPublished: true };

      if (typeof search === 'string' && search.trim()) {
        const regex = new RegExp(escapeRegex(search.trim()), 'i');
        filter.$or = [{ name: regex }, { specialization: regex }, { qualifications: regex }];
      }

      if (typeof specialization === 'string' && specialization.trim() && specialization.trim() !== 'All') {
        filter.specialization = specialization.trim();
      }

      const [totalItems, allSpecializations] = await Promise.all([
        Doctor.countDocuments(filter),
        Doctor.distinct('specialization', { isPublished: true })
      ]);

      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const doctors = await Doctor.find(filter)
        .select('-displayOrder')
        .sort({ name: 1, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const doctorsWithAvailability = await Promise.all(
        doctors.map(async (doc) => {
          const normalized = normalizeDoctorDoc(doc);
          const availability = await AvailabilityService.getDoctorStatusOnDate(
            normalized,
            typeof date === 'string' ? date : undefined
          );
          return {
            ...normalized,
            currentAvailability: availability
          };
        })
      );

      res.status(200).json({
        success: true,
        count: doctorsWithAvailability.length,
        data: doctorsWithAvailability,
        pagination,
        filters: {
          specializations: (allSpecializations as string[]).filter(Boolean).sort()
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Public: Get published doctor by slug with dynamic availability
  static async getPublicDoctorBySlug(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { slug } = req.params;
      const doctor = await Doctor.findOne({ slug, isPublished: true }).select('-displayOrder').lean();

      if (!doctor) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      const normalized = normalizeDoctorDoc(doctor);
      const availability = await AvailabilityService.getDoctorStatusOnDate(normalized);

      res.status(200).json({
        success: true,
        data: {
          ...normalized,
          currentAvailability: availability
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get doctors with server-side pagination, search & visibility filter
  static async getAdminDoctors(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        filter.$or = [{ name: regex }, { specialization: regex }, { qualifications: regex }];
      }

      if (isPublished !== undefined && isPublished !== '') {
        filter.isPublished = isPublished === 'true';
      }

      const totalItems = await Doctor.countDocuments(filter);
      const { skip, limit, pagination } = buildPaginationMeta(parsed.value.page, parsed.value.limit, totalItems);

      const doctors = await Doctor.find(filter)
        .select('-displayOrder')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
      const normalizedDoctors = doctors.map(normalizeDoctorDoc);

      res.status(200).json({
        success: true,
        count: normalizedDoctors.length,
        data: normalizedDoctors,
        pagination
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get single doctor by ID
  static async getDoctorById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const doctor = await Doctor.findById(id).lean();

      if (!doctor) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      res.status(200).json({
        success: true,
        data: normalizeDoctorDoc(doctor)
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create doctor
  static async createDoctor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      let baseSlug = slugify(data.name);
      let uniqueSlug = baseSlug;
      let count = 1;

      while (await Doctor.findOne({ slug: uniqueSlug })) {
        uniqueSlug = `${baseSlug}-${count}`;
        count++;
      }

      const doctor = await Doctor.create({
        ...data,
        slug: uniqueSlug
      });

      res.status(201).json({
        success: true,
        message: 'Doctor created successfully',
        data: doctor
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update doctor
  static async updateDoctor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const data = req.body;

      const existing = await Doctor.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      if (data.name && data.name !== existing.name) {
        let baseSlug = slugify(data.name);
        let uniqueSlug = baseSlug;
        let count = 1;
        while (await Doctor.findOne({ slug: uniqueSlug, _id: { $ne: id } })) {
          uniqueSlug = `${baseSlug}-${count}`;
          count++;
        }
        data.slug = uniqueSlug;
      }

      const updated = await Doctor.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true });

      res.status(200).json({
        success: true,
        message: 'Doctor updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete doctor
  static async deleteDoctor(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const doctor = await Doctor.findByIdAndDelete(id);

      if (!doctor) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      await DoctorAvailability.deleteMany({ doctorId: id });

      res.status(200).json({
        success: true,
        message: 'Doctor and associated availability records deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
