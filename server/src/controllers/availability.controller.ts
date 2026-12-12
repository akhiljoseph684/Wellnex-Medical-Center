import { Request, Response, NextFunction } from 'express';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { Doctor } from '../models/Doctor.js';
import { AvailabilityService } from '../services/availability.service.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export class AvailabilityController {
  // Public: Get effective status for a doctor on a date
  static async getDoctorStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const doctorId = req.params.doctorId as string;
      const { date } = req.query;

      const doctor = await Doctor.findById(doctorId).lean();
      if (!doctor) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      const status = await AvailabilityService.getDoctorStatusOnDate(
        doctor,
        typeof date === 'string' ? date : undefined
      );

      res.status(200).json({
        success: true,
        data: {
          doctor: {
            id: doctor._id,
            name: doctor.name,
            consultationSchedule: doctor.consultationSchedule
          },
          availability: status
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Get all availability records
  static async getAdminAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { doctorId, status, date } = req.query;
      const filter: any = {};

      if (doctorId) {
        filter.doctorId = doctorId;
      }

      if (status) {
        filter.status = status;
      }

      if (date && typeof date === 'string') {
        filter.startDate = { $lte: date };
        filter.endDate = { $gte: date };
      }

      const records = await DoctorAvailability.find(filter)
        .populate('doctorId', 'name specialization qualifications')
        .sort({ startDate: -1 });

      res.status(200).json({
        success: true,
        count: records.length,
        data: records
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Create availability record for a doctor
  static async createAvailability(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const doctorId = req.params.id || req.body.doctorId;
      const { status, startDate, endDate, session, startTime, endTime, note } = req.body;

      const doctor = await Doctor.findById(doctorId);
      if (!doctor) {
        res.status(404).json({ success: false, message: 'Doctor not found' });
        return;
      }

      // Check conflict
      const hasConflict = await AvailabilityService.checkDateConflict(doctorId, startDate, endDate);
      if (hasConflict) {
        res.status(400).json({
          success: false,
          message: 'An availability record already overlaps with the selected date range for this doctor.'
        });
        return;
      }

      const record = await DoctorAvailability.create({
        doctorId,
        status,
        startDate,
        endDate,
        date: startDate === endDate ? startDate : undefined,
        session,
        startTime,
        endTime,
        note,
        createdBy: req.admin?._id
      });

      res.status(201).json({
        success: true,
        message: 'Doctor availability record created successfully',
        data: record
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Update availability record
  static async updateAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status, startDate, endDate, session, startTime, endTime, note } = req.body;

      const existing = await DoctorAvailability.findById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Availability record not found' });
        return;
      }

      // Check conflict excluding current record
      const hasConflict = await AvailabilityService.checkDateConflict(
        existing.doctorId,
        startDate,
        endDate,
        existing._id
      );

      if (hasConflict) {
        res.status(400).json({
          success: false,
          message: 'An availability record already overlaps with the updated date range for this doctor.'
        });
        return;
      }

      const updated = await DoctorAvailability.findByIdAndUpdate(
        id,
        {
          status,
          startDate,
          endDate,
          date: startDate === endDate ? startDate : undefined,
          session,
          startTime,
          endTime,
          note
        },
        { new: true }
      ).populate('doctorId', 'name specialization qualifications');

      res.status(200).json({
        success: true,
        message: 'Doctor availability record updated successfully',
        data: updated
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin: Delete availability record
  static async deleteAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const record = await DoctorAvailability.findByIdAndDelete(id);

      if (!record) {
        res.status(404).json({ success: false, message: 'Availability record not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Availability record deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
