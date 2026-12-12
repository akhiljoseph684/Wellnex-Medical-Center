import mongoose, { Schema, Document } from 'mongoose';
import {
  WeeklyConsultationSchedule,
  getDefaultWeeklyConsultationSchedule
} from '../utils/schedule.js';

export interface IDoctor extends Document {
  name: string;
  slug: string;
  qualifications: string;
  specialization: string;
  experience?: string;
  registrationNumber?: string;
  description?: string;
  image?: {
    url: string;
    publicId?: string;
  };
  consultationSchedule: WeeklyConsultationSchedule;
  whatsappNumber?: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DayConsultationSchema = new Schema(
  {
    isAvailable: { type: Boolean, default: false },
    startTime: { type: String, default: '', trim: true },
    endTime: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const defaults = getDefaultWeeklyConsultationSchedule();

const WeeklyConsultationSchema = new Schema(
  {
    monday: { type: DayConsultationSchema, default: () => ({ ...defaults.monday }) },
    tuesday: { type: DayConsultationSchema, default: () => ({ ...defaults.tuesday }) },
    wednesday: { type: DayConsultationSchema, default: () => ({ ...defaults.wednesday }) },
    thursday: { type: DayConsultationSchema, default: () => ({ ...defaults.thursday }) },
    friday: { type: DayConsultationSchema, default: () => ({ ...defaults.friday }) },
    saturday: { type: DayConsultationSchema, default: () => ({ ...defaults.saturday }) },
    sunday: { type: DayConsultationSchema, default: () => ({ ...defaults.sunday }) }
  },
  { _id: false }
);

const DoctorSchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    qualifications: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    experience: { type: String, default: '', trim: true },
    registrationNumber: { type: String, default: '', trim: true },
    description: { type: String, default: '', trim: true },
    image: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' }
    },
    consultationSchedule: {
      type: WeeklyConsultationSchema,
      required: true,
      default: () => getDefaultWeeklyConsultationSchedule()
    },
    whatsappNumber: { type: String, default: '', trim: true },
    isPublished: { type: Boolean, default: true }
  },
  {
    timestamps: true
  }
);

DoctorSchema.index({ isPublished: 1, name: 1 });
DoctorSchema.index({ isPublished: 1, createdAt: -1 });

export const Doctor = mongoose.model<IDoctor>('Doctor', DoctorSchema);
