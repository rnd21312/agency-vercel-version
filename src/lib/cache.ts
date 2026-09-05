import { revalidatePath, revalidateTag } from "next/cache";

import { locales } from "@/lib/i18n";
import { logger } from "@/lib/logger";

/**
 * Cache invalidation after a publish.
 *
 * Next 16 changed `revalidateTag` to require a `cacheLife` profile as its
 * second argument; the one-argument form is deprecated and type-errors. `"max"`
 * marks the tag stale and lets readers see the previous value while the new one
 * renders, which is the right trade for editorial content.
 *
 * Public content routes are additionally `revalidatePath`-ed because they are
 * rendered dynamically rather than through a tagged `use cache` boundary, so a
 * tag alone would not reach them.
 */
export const CACHE_TAGS = {
  projects: "projects",
  posts: "posts",
  services: "services",
  team: "team",
  clients: "clients",
  testimonials: "testimonials",
  faqs: "faqs",
  navigation: "navigation",
  settings: "settings",
  media: "media",
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

function safeRevalidateTag(tag: string) {
  try {
    revalidateTag(tag, "max");
  } catch (error) {
    // Revalidation must never turn a successful publish into a failed one.
    logger.warn("revalidateTag failed", { tag, error });
  }
}

function safeRevalidatePath(path: string, type?: "page" | "layout") {
  try {
    revalidatePath(path, type);
  } catch (error) {
    logger.warn("revalidatePath failed", { path, error });
  }
}

/** Invalidates every localised route that renders projects. */
export function revalidateProjects(slug?: string) {
  safeRevalidateTag(CACHE_TAGS.projects);
  for (const locale of locales) {
    safeRevalidatePath(`/${locale}/explore`);
    safeRevalidatePath(`/${locale}`);
    if (slug) safeRevalidatePath(`/${locale}/work/${slug}`);
  }
  safeRevalidatePath("/sitemap.xml");
}

/** Invalidates every localised route that renders posts. */
export function revalidatePosts(slug?: string) {
  safeRevalidateTag(CACHE_TAGS.posts);
  for (const locale of locales) {
    safeRevalidatePath(`/${locale}/blog`);
    safeRevalidatePath(`/${locale}/blog/rss.xml`);
    if (slug) safeRevalidatePath(`/${locale}/blog/${slug}`);
  }
  safeRevalidatePath("/sitemap.xml");
}

/** Invalidates structured content that appears across the whole public site. */
export function revalidateSiteContent(tag: CacheTag) {
  safeRevalidateTag(tag);
  for (const locale of locales) {
    safeRevalidatePath(`/${locale}`, "layout");
  }
}
