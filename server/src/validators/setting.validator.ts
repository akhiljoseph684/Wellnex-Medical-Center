import { z } from 'zod';
import { DAYS_OF_WEEK, isEndTimeAfterStartTime, isValidTimeHHmm } from '../utils/schedule.js';

const imageRefSchema = z.union([
  z.object({
    url: z.string(),
    publicId: z.string().optional().default('')
  }),
  z.string().transform((url) => ({ url, publicId: '' }))
]);

const dayOperatingHoursSchema = z
  .object({
    isOpen: z.boolean(),
    startTime: z.string().optional().default(''),
    endTime: z.string().optional().default('')
  })
  .superRefine((val, ctx) => {
    if (!val.isOpen) return;

    if (!val.startTime || !isValidTimeHHmm(val.startTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startTime'],
        message: 'Start time is required in HH:mm format when open'
      });
    }
    if (!val.endTime || !isValidTimeHHmm(val.endTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time is required in HH:mm format when open'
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

export const weeklyOperatingHoursSchema = z.object({
  monday: dayOperatingHoursSchema,
  tuesday: dayOperatingHoursSchema,
  wednesday: dayOperatingHoursSchema,
  thursday: dayOperatingHoursSchema,
  friday: dayOperatingHoursSchema,
  saturday: dayOperatingHoursSchema,
  sunday: dayOperatingHoursSchema
});

const optionalUrlSchema = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val),
    'URL must start with http:// or https://'
  );

export function isValidGoogleMapsEmbedUrl(val: string): boolean {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const isGoogleDomain =
      host === 'www.google.com' ||
      host === 'google.com' ||
      host === 'maps.google.com' ||
      host.startsWith('www.google.');
    if (!isGoogleDomain) return false;
    return (
      parsed.pathname.startsWith('/maps/embed') ||
      parsed.pathname.startsWith('/maps/d/embed') ||
      (parsed.pathname.startsWith('/maps') && parsed.searchParams.get('output') === 'embed')
    );
  } catch {
    return false;
  }
}

const optionalGoogleEmbedUrlSchema = z
  .string()
  .trim()
  .optional()
  .default('')
  .refine(
    isValidGoogleMapsEmbedUrl,
    'Google Maps Embed URL must be a valid https:// Google Maps embed src URL (from Google Maps -> Share -> Embed a map).'
  );

export const businessInfoSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required'),
  tagline: z.string().trim().optional().default(''),
  logo: imageRefSchema.optional(),
  heroBanner: imageRefSchema.optional(),
  phoneNumber: z.string().trim().optional().default(''),
  whatsappNumber: z.string().trim().optional().default(''),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().trim().optional().default(''),
  googleMapsUrl: optionalUrlSchema,
  googleMapsEmbedUrl: optionalGoogleEmbedUrlSchema,
  instagramUrl: optionalUrlSchema,
  timezone: z.string().trim().optional().default('Asia/Kolkata')
});

export const aboutSectionSchema = z.object({
  introduction: z.string().trim().optional().default(''),
  vision: z.string().trim().optional().default(''),
  mission: z.string().trim().optional().default(''),
  approach: z.string().trim().optional().default(''),
  images: z.array(imageRefSchema).optional().default([])
});

export const socialLinksSchema = z.object({
  facebook: optionalUrlSchema,
  instagram: optionalUrlSchema,
  youtube: optionalUrlSchema,
  linkedin: optionalUrlSchema
});

// Allows updating either full settings or any individual subset/section
export const settingSchema = z.object({
  businessName: z.string().trim().min(1, 'Business name is required').optional(),
  tagline: z.string().trim().optional(),
  timezone: z.string().trim().optional(),
  logo: imageRefSchema.optional(),
  heroBanner: imageRefSchema.optional(),
  phoneNumber: z.string().trim().optional(),
  whatsappNumber: z.string().trim().optional(),
  email: z.string().trim().email('Invalid email address').optional().or(z.literal('')),
  address: z.string().trim().optional(),
  googleMapsUrl: optionalUrlSchema.optional(),
  googleMapsEmbedUrl: optionalGoogleEmbedUrlSchema.optional(),
  instagramUrl: optionalUrlSchema.optional(),
  operatingHours: weeklyOperatingHoursSchema.optional(),
  about: aboutSectionSchema.optional(),
  pharmacyInfo: z
    .object({
      introduction: z.string().optional(),
      availability: z.string().optional(),
      operatingHours: z.string().optional(),
      contactNumber: z.string().optional(),
      images: z.array(imageRefSchema).optional()
    })
    .optional(),
  labInfo: z
    .object({
      introduction: z.string().optional(),
      operatingHours: z.string().optional(),
      images: z.array(imageRefSchema).optional()
    })
    .optional(),
  socialLinks: socialLinksSchema.optional()
});

export const SECTION_VALIDATORS: Record<string, z.ZodSchema> = {
  business: businessInfoSchema,
  hours: z.object({ operatingHours: weeklyOperatingHoursSchema }),
  about: z.object({ about: aboutSectionSchema }),
  social: z.object({ socialLinks: socialLinksSchema })
};

export { DAYS_OF_WEEK };
export type SettingInput = z.infer<typeof settingSchema>;
