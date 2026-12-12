import { z } from 'zod';

const imageSchema = z.union([
  z.object({
    url: z.string(),
    publicId: z.string().optional().default('')
  }),
  z.string().transform((url) => ({ url, publicId: '' }))
]);

export const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Service name is required (min 2 characters)'),
  description: z.string().trim().min(5, 'Short service description is required'),
  icon: z.string().trim().optional().default('stethoscope'),
  image: imageSchema.optional().default({ url: '', publicId: '' }),
  isPublished: z.boolean().optional().default(true)
});

export type ServiceInput = z.infer<typeof serviceSchema>;
