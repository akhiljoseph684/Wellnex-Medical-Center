export const DAYS_OF_WEEK = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday'
] as const;

export type DayOfWeek = typeof DAYS_OF_WEEK[number];

export interface ImageRef {
  url: string;
  publicId?: string;
}

export interface DayOperatingHours {
  isOpen: boolean;
  startTime: string;
  endTime: string;
}

export type WeeklyOperatingHours = Record<DayOfWeek, DayOperatingHours>;

export interface DayConsultationSchedule {
  isAvailable: boolean;
  startTime: string;
  endTime: string;
}

export type WeeklyConsultationSchedule = Record<DayOfWeek, DayConsultationSchedule>;

export type AvailabilityStatus = 'AVAILABLE' | 'OPENS_LATER' | 'ON_LEAVE' | 'HALF_DAY' | 'NOT_AVAILABLE';
export type HalfDaySession = 'MORNING' | 'AFTERNOON' | 'CUSTOM';

export interface DoctorComputedStatus {
  status: AvailabilityStatus;
  label: string;
  message: string;
  badgeColor: 'green' | 'red' | 'orange' | 'grey';
  isAvailableNow: boolean;
  day: string;
  date: string;
  nextAvailableTime: string | null;
  session?: HalfDaySession;
  startTime?: string;
  endTime?: string;
  startDate?: string;
  endDate?: string;
  reason?: string;
  note?: string;
  isSpecialStatus: boolean;
}

export interface Doctor {
  _id: string;
  name: string;
  slug: string;
  qualifications: string;
  specialization: string;
  experience?: string;
  registrationNumber?: string;
  description?: string;
  image?: ImageRef;
  consultationSchedule: WeeklyConsultationSchedule;
  whatsappNumber?: string;
  isPublished: boolean;
  currentAvailability?: DoctorComputedStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface MedicalService {
  _id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  image?: ImageRef;
  isPublished: boolean;
}

export interface LabPackage {
  _id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  offerPrice?: number | null;
  discountPercent?: number;
  tests: string[];
  image?: ImageRef;
  isPublished: boolean;
}

export interface InstagramReel {
  _id: string;
  instagramUrl: string;
  title?: string;
  caption?: string;
  thumbnail?: string;
  videoUrl?: ImageRef;
  isPublished: boolean;
  updatedAt?: string;
}

export interface BusinessSettings {
  _id?: string;
  businessName: string;
  tagline?: string;
  timezone: string;
  logo?: ImageRef;
  heroBanner?: ImageRef;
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
    images: ImageRef[];
  };
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
    linkedin: string;
  };
}

export interface PaginationMeta {
  currentPage: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: PaginationMeta;
  filters?: {
    specializations?: string[];
  };
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  count?: number;
  pagination?: PaginationMeta;
  filters?: {
    specializations?: string[];
  };
}
