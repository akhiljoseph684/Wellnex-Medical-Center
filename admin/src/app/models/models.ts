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

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt?: string;
  activeSessionsCount?: number;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  data: {
    sessionDays?: number;
    admin: AdminUser;
  };
}

export type AvailabilityStatus = 'AVAILABLE' | 'ON_LEAVE' | 'HALF_DAY' | 'UNAVAILABLE';
export type HalfDaySession = 'MORNING' | 'AFTERNOON' | 'CUSTOM';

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
}

export interface DoctorAvailability {
  _id: string;
  doctorId: {
    _id: string;
    name: string;
    specialization: string;
    qualifications?: string;
  } | string;
  status: AvailabilityStatus;
  startDate: string;
  endDate: string;
  session?: HalfDaySession;
  startTime?: string;
  endTime?: string;
  note?: string;
  createdAt?: string;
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

export interface DashboardStats {
  doctors: {
    total: number;
    published: number;
    unpublished: number;
    onLeaveToday: number;
  };
  labPackages: {
    total: number;
    published: number;
  };
  services: {
    total: number;
    published: number;
  };
  instagramReels: {
    total: number;
    published: number;
  };
}

export interface CloudinarySignature {
  timestamp: number;
  signature: string;
  apiKey: string;
  cloudName: string;
  folder: string;
}

export interface PaginationMeta {
  currentPage: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  code?: string;
  data: T;
  count?: number;
  pagination?: PaginationMeta;
  errors?: Array<{ field: string; message: string }>;
}
