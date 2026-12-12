import { z } from 'zod';
import { isEndTimeAfterStartTime, isValidTimeHHmm } from '../utils/schedule.js';

const dayScheduleSchema = z
  .object({
    isAvailable: z.boolean(),
    startTime: z.string().optional().default(''),
    endTime: z.string().optional().default('')
  })
  .superRefine((val, ctx) => {
    if (!val.isAvailable) return;

    if (!val.startTime || !isValidTimeHHmm(val.startTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startTime'],
        message: 'Start time is required in HH:mm format when available'
      });
    }
    if (!val.endTime || !isValidTimeHHmm(val.endTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time is required in HH:mm format when available'
      });
    }
    if (
      val.startTime &&
      val.endTime &&
      isValidTimeHHmm(val.startTime) &&
      isValidTimeHHmm(val.endTime) &&
      !isEndTimeAfterStartTime(val.startTime, val.endTime)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be later than start time'
      });
    }
  });

export const weeklyConsultationScheduleSchema = z.object({
  monday: dayScheduleSchema,
  tuesday: dayScheduleSchema,
  wednesday: dayScheduleSchema,
  thursday: dayScheduleSchema,
  friday: dayScheduleSchema,
  saturday: dayScheduleSchema,
  sunday: dayScheduleSchema
});

export const doctorSchema = z.object({
  name: z.string().trim().min(2, 'Name is required and must be at least 2 characters'),
  qualifications: z.string().trim().min(2, 'Qualifications are required (e.g. MBBS, MD)'),
  specialization: z.string().trim().min(2, 'Specialization is required (e.g. General Medicine)'),
  experience: z.string().trim().optional().default(''),
  registrationNumber: z.string().trim().optional().default(''),
  description: z.string().trim().optional().default(''),
  image: z
    .object({
      url: z.string(),
      publicId: z.string().optional().default('')
    })
    .optional(),
  consultationSchedule: weeklyConsultationScheduleSchema,
  whatsappNumber: z.string().trim().optional().default(''),
  isPublished: z.boolean().optional().default(true)
});

export type DoctorInput = z.infer<typeof doctorSchema>;
