import { z } from "zod";

import { bilingualSeoSchema, slugSchema } from "@/schemas/content.schema";

/** What one locale of a project carries. Both locales are always required. */
export const projectTranslationSchema = z.object({
  title: z.string().trim().min(1, "Required"),
  summary: z.string().trim(),
});

/**
 * A full project save.
 *
 * `externalUrl` is only shape-checked here. Whether the URL is one we are
 * willing to send a reader to is decided by `safeExternalUrl` in the action -
 * a scheme allowlist is a security decision, not a validation one, and it does
 * not belong in a schema a client component may import.
 */
export const saveProjectSchema = z.object({
  id: z.string().uuid(),
  slug: slugSchema,
  clientId: z.string().uuid().nullable(),
  year: z.number().int().min(1900).max(2200).nullable(),
  coverMediaId: z.string().uuid().nullable(),
  featured: z.boolean(),
  explorePriority: z.number().int().min(0).max(999),
  externalUrl: z.string().trim().nullable(),
  credits: z.array(z.object({ role: z.string().trim(), name: z.string().trim() })),
  translations: z.object({ en: projectTranslationSchema, ar: projectTranslationSchema }),
  sections: z.array(z.object({ type: z.string(), data: z.record(z.string(), z.unknown()) })),
  mediaIds: z.array(z.string().uuid()),
  serviceIds: z.array(z.string().uuid()),
  tagIds: z.array(z.string().uuid()),
  categoryIds: z.array(z.string().uuid()),
  hashtags: z.array(z.string()),
  seo: bilingualSeoSchema,
});
