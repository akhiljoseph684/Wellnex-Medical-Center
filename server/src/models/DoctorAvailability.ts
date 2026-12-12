import mongoose, { Schema, Document, Types } from 'mongoose';

export type AvailabilityStatus = 'AVAILABLE' | 'ON_LEAVE' | 'HALF_DAY' | 'UNAVAILABLE';
export type HalfDaySession = 'MORNING' | 'AFTERNOON' | 'CUSTOM';

export interface IDoctorAvailability extends Document {
  doctorId: Types.ObjectId;
  status: AvailabilityStatus;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  date?: string;      // YYYY-MM-DD for single day
  session?: HalfDaySession;
  startTime?: string; // HH:mm
  endTime?: string;   // HH:mm
  note?: string;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const DoctorAvailabilitySchema: Schema = new Schema(
  {
    doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true, index: true },
    status: {
      type: String,
      enum: ['AVAILABLE', 'ON_LEAVE', 'HALF_DAY', 'UNAVAILABLE'],
      required: true
    },
    startDate: { type: String, required: true }, // Format: YYYY-MM-DD
    endDate: { type: String, required: true },   // Format: YYYY-MM-DD
    date: { type: String },                      // Single date alias if single-day
    session: {
      type: String,
      enum: ['MORNING', 'AFTERNOON', 'CUSTOM'],
      default: undefined
    },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    note: { type: String, default: '', trim: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Admin' }
  },
  {
    timestamps: true
  }
);

// Indexes to speed up queries by doctorId and date ranges
DoctorAvailabilitySchema.index({ doctorId: 1, startDate: 1, endDate: 1 });
DoctorAvailabilitySchema.index({ startDate: 1, endDate: 1 });

export const DoctorAvailability = mongoose.model<IDoctorAvailability>('DoctorAvailability', DoctorAvailabilitySchema);
