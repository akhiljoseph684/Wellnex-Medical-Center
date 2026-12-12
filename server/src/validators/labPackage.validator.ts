import { z } from 'zod';

export const labPackageSchema = z
  .object({
    name: z.string().trim().min(2, 'Package name is required'),
    description: z.string().trim().optional().default(''),
    price: z.coerce
      .number({ invalid_type_error: 'Original price must be a valid number' })
      .min(0, 'Original price cannot be negative'),
    offerPrice: z
      .union([
        z.coerce.number().min(0, 'Offer price cannot be negative'),
        z.null(),
        z.literal('').transform(() => null)
      ])
      .optional()
      .default(null),
    tests: z
      .array(z.string().trim().min(1, 'Test name cannot be empty'))
      .min(1, 'At least one included test is required'),
    image: z
      .object({
        url: z.string(),
        publicId: z.string().optional().default('')
      })
      .optional()
      .default({ url: '', publicId: '' }),
    isPublished: z.boolean().optional().default(true)
  })
  .superRefine((data, ctx) => {
    if (data.offerPrice !== null && data.offerPrice !== undefined && data.offerPrice > data.price) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['offerPrice'],
        message: 'Offer price cannot exceed original price'
      });
    }
  });

export type LabPackageInput = z.infer<typeof labPackageSchema>;
