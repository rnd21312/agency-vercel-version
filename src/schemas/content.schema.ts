import { z } from "zod";

import { slugify } from "@/lib/slug";

/**
 * The parts every editable content type shares.
 *
 * Posts and projects are different shapes, but their slug, their SEO record and
 * their publishing workflow are the same thing described twice. They were, in
 * fact, written out twice - identical `statusSchema` blocks in two action files
 * that had to be kept in step by hand. They live here instead.
 */

/**
 * A slug is normalised on the way in, not merely checked.
 *
 * `transform` runs before `refine`, so the length check sees what will actually
 * be stored: an input of "!!!" normalises to an empty string and is rejected,
 * rather than being saved as an unreachable URL.
 */
export const slugSchema = z
  .string()
  .trim()
  .min(1, "A slug is required")
  .transform(slugify)
  .refine((value) => value.length > 0, "Slug must contain letters or numbers");

/** One locale's SEO overrides. Every field is nullable: unset means inherit. */
export const seoLocaleSchema = z.object({
  title: z.string().nullable(),
  description: z.string().nullable(),
  noIndex: z.boolean(),
  ogMediaId: z.string().uuid().nullable(),
  canonicalUrl: z.string().nullable(),
});

/** Both locales together, as every content type stores them. */
export const bilingualSeoSchema = z.object({ en: seoLocaleSchema, ar: seoLocaleSchema });

/**
 * A publishing transition.
 *
 * `scheduledFor` is optional here and checked by the action, which is the only
 * place that knows whether the transition was `schedule`.
 */
export const publishTransitionSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["submit", "publish", "unpublish", "schedule", "archive"]),
  scheduledFor: z.string().datetime().optional(),
});
