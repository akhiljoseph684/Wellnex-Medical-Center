import mongoose, { Schema, Document } from 'mongoose';
import {
  WeeklyOperatingHours,
  getDefaultWeeklyOperatingHours
} from '../utils/schedule.js';

export interface IImageRef {
  url: string;
  publicId?: string;
}

export interface ISetting extends Document {
  businessName: string;
  tagline?: string;
  timezone: string;
  logo?: IImageRef;
  heroBanner?: IImageRef;
  phoneNumber: string;
  whatsappNumber: string;
  email: string;
  address: string;
  googleMapsUrl: string;
  googleMapsEmbedUrl: string;
  instagramUrl: string;
  operatingHours: WeeklyOperatingHours;
  about: {
    introduction: string;
    vision: string;
    mission: string;
    approach: string;
    images: IImageRef[];
  };
  pharmacyInfo?: {
    introduction?: string;
    availability?: string;
    operatingHours?: string;
    contactNumber?: string;
    images?: IImageRef[];
  };
  labInfo?: {
    introduction?: string;
    operatingHours?: string;
    images?: IImageRef[];
  };
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
    linkedin: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ImageRefSchema = new Schema(
  {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' }
  },
  { _id: false }
);

const DayOperatingHoursSchema = new Schema(
  {
    isOpen: { type: Boolean, default: true },
    startTime: { type: String, default: '08:00', trim: true },
    endTime: { type: String, default: '21:00', trim: true }
  },
  { _id: false }
);

const defaults = getDefaultWeeklyOperatingHours();

const OperatingHoursSchema = new Schema(
  {
    monday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.monday }) },
    tuesday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.tuesday }) },
    wednesday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.wednesday }) },
    thursday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.thursday }) },
    friday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.friday }) },
    saturday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.saturday }) },
    sunday: { type: DayOperatingHoursSchema, default: () => ({ ...defaults.sunday }) }
  },
  { _id: false }
);

const SettingSchema: Schema = new Schema(
  {
    businessName: { type: String, default: 'Wellnex Medical Center', trim: true },
    tagline: { type: String, default: 'Compassionate Care, Advanced Medicine', trim: true },
    timezone: { type: String, default: 'Asia/Kolkata', trim: true },
    logo: { type: ImageRefSchema, default: () => ({ url: '', publicId: '' }) },
    heroBanner: { type: ImageRefSchema, default: () => ({ url: '', publicId: '' }) },
    phoneNumber: { type: String, default: '', trim: true },
    whatsappNumber: { type: String, default: '', trim: true },
    email: { type: String, default: 'info@wellnexmedicalcenter.in', trim: true },
    address: { type: String, default: '', trim: true },
    googleMapsUrl: { type: String, default: '', trim: true },
    googleMapsEmbedUrl: { type: String, default: '', trim: true },
    instagramUrl: { type: String, default: '', trim: true },
    operatingHours: {
      type: OperatingHoursSchema,
      default: () => getDefaultWeeklyOperatingHours()
    },
    about: {
      introduction: { type: String, default: '' },
      vision: { type: String, default: '' },
      mission: { type: String, default: '' },
      approach: { type: String, default: '' },
      images: { type: [ImageRefSchema], default: [] }
    },
    pharmacyInfo: {
      introduction: { type: String, default: '' },
      availability: { type: String, default: '24/7 Availability' },
      operatingHours: { type: String, default: '24 Hours Open' },
      contactNumber: { type: String, default: '' },
      images: { type: [ImageRefSchema], default: [] }
    },
    labInfo: {
      introduction: { type: String, default: '' },
      operatingHours: { type: String, default: '7:00 AM - 8:00 PM' },
      images: { type: [ImageRefSchema], default: [] }
    },
    socialLinks: {
      facebook: { type: String, default: '', trim: true },
      instagram: { type: String, default: '', trim: true },
      youtube: { type: String, default: '', trim: true },
      linkedin: { type: String, default: '', trim: true }
    }
  },
  {
    timestamps: true
  }
);

export const Setting = mongoose.model<ISetting>('Setting', SettingSchema);
