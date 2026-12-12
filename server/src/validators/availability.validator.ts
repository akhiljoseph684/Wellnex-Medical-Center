import { z } from 'zod';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const availabilitySchema = z.object({
  doctorId: z.string().min(1, 'Doctor ID is required'),
  status: z.enum(['AVAILABLE', 'ON_LEAVE', 'HALF_DAY', 'UNAVAILABLE']),
  startDate: z.string().regex(dateRegex, 'startDate must be in YYYY-MM-DD format'),
  endDate: z.string().regex(dateRegex, 'endDate must be in YYYY-MM-DD format'),
  date: z.string().regex(dateRegex, 'date must be in YYYY-MM-DD format').optional(),
  session: z.enum(['MORNING', 'AFTERNOON', 'CUSTOM']).optional(),
  startTime: z.string().optional().default(''),
  endTime: z.string().optional().default(''),
  note: z.string().optional().default('')
}).refine((data) => {
  return data.startDate <= data.endDate;
}, {
  message: 'startDate must be on or before endDate',
  path: ['endDate']
});

export type AvailabilityInput = z.infer<typeof availabilitySchema>;
