import { z } from 'zod';

export const facilitySchema = z.object({
  name: z.string().min(2, 'Facility name is required'),
  description: z.string().min(5, 'Facility description is required'),
  image: z.object({
    url: z.string(),
    publicId: z.string().optional()
  }).optional(),
  isPublished: z.boolean().optional().default(true)
});

export type FacilityInput = z.infer<typeof facilitySchema>;
