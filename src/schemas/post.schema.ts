import { z } from "zod";

import { bilingualSeoSchema, slugSchema } from "@/schemas/content.schema";

/** What one locale of a post carries. Both locales are always required. */
export const postTranslationSchema = z.object({
  title: z.string().trim().min(1, "Required"),
  excerpt: z.string().trim(),
  body: z.string(),
});

/**
 * A full post save.
 *
 * `body` arrives as HTML and is *not* sanitised here: sanitising is a
 * server-side concern the action performs after parsing, so a schema shared
 * with a client component can never be mistaken for the thing that made the
 * markup safe.
 */
export const savePostSchema = z.object({
  id: z.string().uuid(),
  slug: slugSchema,
  authorId: z.string().uuid().nullable(),
  categoryId: z.string().uuid().nullable(),
  coverMediaId: z.string().uuid().nullable(),
  featured: z.boolean(),
  translations: z.object({ en: postTranslationSchema, ar: postTranslationSchema }),
  tagIds: z.array(z.string().uuid()),
  hashtags: z.array(z.string()),
  seo: bilingualSeoSchema,
});
