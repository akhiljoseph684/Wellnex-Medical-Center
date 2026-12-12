import { z } from 'zod';

export const instagramReelSchema = z.object({
  instagramUrl: z.string().url('Must be a valid URL').refine(
    (url) => /instagram\.com\/(reel|p)\/([A-Za-z0-9_-]+)/i.test(url),
    {
      message: 'Must be a valid Instagram reel or post URL (e.g., https://www.instagram.com/reel/xyz123/)'
    }
  ),
  title: z.string().optional().default(''),
  caption: z.string().optional().default(''),
  thumbnail: z.string().optional().default(''),
  videoUrl: z
    .object({
      url: z.string(),
      publicId: z.string().optional().default('')
    })
    .optional(),
  isPublished: z.boolean().optional().default(true)
});

export type InstagramReelInput = z.infer<typeof instagramReelSchema>;
