import type { MetadataRoute } from "next";
import { and, eq, isNull } from "drizzle-orm";

import { db } from "@/db";
import { posts, projects, seoRecords, services, tags } from "@/db/schema";
import { hashtags } from "@/db/schema-discovery";
import { locales } from "@/lib/i18n";
import { env } from "@/lib/env";

/**
 * Sitemap built from the database, not from a fixed list.
 *
 * Only published, untrashed content appears, and anything an editor marked
 * no-index is excluded — a sitemap that advertises a page the robots meta tag
 * then forbids is a contradiction search engines report as an error.
 *
 * `lastModified` uses the real row timestamp so a crawler can tell what
 * actually changed.
 */
// Rendered per request rather than at build time: the sitemap reflects live
// content, and a build must never need a database connection.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.SITE_URL.replace(/\/$/, "");

  const [projectRows, postRows, serviceRows, tagRows, hashtagRows, noIndex] = await Promise.all([
    db
      .select({ slug: projects.slug, id: projects.id, updatedAt: projects.updatedAt })
      .from(projects)
      .where(and(eq(projects.status, "published"), isNull(projects.deletedAt))),
    db
      .select({ slug: posts.slug, id: posts.id, updatedAt: posts.updatedAt })
      .from(posts)
      .where(and(eq(posts.status, "published"), isNull(posts.deletedAt))),
    db
      .select({ slug: services.slug, updatedAt: services.updatedAt })
      .from(services)
      .where(eq(services.active, true)),
    db.select({ slug: tags.slug, updatedAt: tags.updatedAt }).from(tags),
    db.select({ slug: hashtags.slug, updatedAt: hashtags.updatedAt }).from(hashtags),
    db
      .select({ entityType: seoRecords.entityType, entityId: seoRecords.entityId })
      .from(seoRecords)
      .where(eq(seoRecords.noIndex, true)),
  ]);

  const hidden = new Set(noIndex.map((r) => `${r.entityType}:${r.entityId}`));

  const staticRoutes = ["", "/explore", "/services", "/studio", "/blog", "/contact"];

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of locales) {
    for (const route of staticRoutes) {
      entries.push({
        url: `${base}/${locale}${route}`,
        lastModified: new Date(),
        changeFrequency: route === "" ? "weekly" : "monthly",
        priority: route === "" ? 1 : 0.8,
      });
    }

    for (const row of projectRows) {
      if (hidden.has(`project:${row.id}`)) continue;
      entries.push({
        url: `${base}/${locale}/work/${row.slug}`,
        lastModified: row.updatedAt,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }

    for (const row of postRows) {
      if (hidden.has(`post:${row.id}`)) continue;
      entries.push({
        url: `${base}/${locale}/blog/${row.slug}`,
        lastModified: row.updatedAt,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    for (const row of serviceRows) {
      entries.push({
        url: `${base}/${locale}/services/${row.slug}`,
        lastModified: row.updatedAt,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    for (const row of tagRows) {
      entries.push({ url: `${base}/${locale}/tags/${row.slug}`, lastModified: row.updatedAt, priority: 0.4 });
    }

    for (const row of hashtagRows) {
      entries.push({
        url: `${base}/${locale}/hashtags/${row.slug}`,
        lastModified: row.updatedAt,
        priority: 0.3,
      });
    }
  }

  return entries;
}
