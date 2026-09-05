import "server-only";

import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { postTranslations, posts, projectTranslations, projects, seoRecords } from "@/db/schema";
import { postViews, projectViews } from "@/db/schema-discovery";

/**
 * First-party reporting.
 *
 * These figures come from the site's own privacy-preserving view table, so they
 * are real whether or not an external analytics provider is configured. They
 * count distinct viewers per day, not requests, so they are lower than a raw
 * hit counter — and honest.
 */

function since(days: number): string {
  const date = new Date(Date.now() - days * 86_400_000);
  return date.toISOString().slice(0, 10);
}

export async function viewSummary(days = 30) {
  const from = since(days);

  const [projectTotal, postTotal] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(projectViews)
      .where(gte(projectViews.day, from)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(postViews)
      .where(gte(postViews.day, from)),
  ]);

  const topProjects = await db
    .select({
      slug: projects.slug,
      title: projectTranslations.title,
      views: sql<number>`count(*)::int`,
    })
    .from(projectViews)
    .innerJoin(projects, eq(projects.id, projectViews.projectId))
    .leftJoin(
      projectTranslations,
      and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, "en")),
    )
    .where(gte(projectViews.day, from))
    .groupBy(projects.slug, projectTranslations.title)
    .orderBy(desc(sql`count(*)`))
    .limit(10);

  const topPosts = await db
    .select({
      slug: posts.slug,
      title: postTranslations.title,
      views: sql<number>`count(*)::int`,
    })
    .from(postViews)
    .innerJoin(posts, eq(posts.id, postViews.postId))
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, "en")),
    )
    .where(gte(postViews.day, from))
    .groupBy(posts.slug, postTranslations.title)
    .orderBy(desc(sql`count(*)`))
    .limit(10);

  return {
    days,
    projectViews: Number(projectTotal[0]?.count ?? 0),
    postViews: Number(postTotal[0]?.count ?? 0),
    topProjects,
    topPosts,
  };
}

export type SeoIssue = {
  kind: "project" | "post";
  id: string;
  slug: string;
  title: string;
  problems: string[];
};

/**
 * Published content whose SEO record is incomplete.
 *
 * Only published items are listed: a draft with no meta description is not a
 * problem yet, and reporting it would bury the ones that are live.
 */
export async function seoIssues(): Promise<SeoIssue[]> {
  const [projectRows, postRows] = await Promise.all([
    db
      .select({
        id: projects.id,
        slug: projects.slug,
        title: projectTranslations.title,
        summary: projectTranslations.summary,
        locale: projectTranslations.locale,
      })
      .from(projects)
      .leftJoin(projectTranslations, eq(projectTranslations.projectId, projects.id))
      .where(and(eq(projects.status, "published"), isNull(projects.deletedAt))),
    db
      .select({
        id: posts.id,
        slug: posts.slug,
        title: postTranslations.title,
        summary: postTranslations.excerpt,
        locale: postTranslations.locale,
      })
      .from(posts)
      .leftJoin(postTranslations, eq(postTranslations.postId, posts.id))
      .where(and(eq(posts.status, "published"), isNull(posts.deletedAt))),
  ]);

  const seo = await db.select().from(seoRecords);
  const seoBy = new Map(seo.map((r) => [`${r.entityType}:${r.entityId}:${r.locale}`, r]));

  function collect(
    kind: "project" | "post",
    rows: { id: string; slug: string; title: string | null; summary: string | null; locale: string | null }[],
  ): SeoIssue[] {
    const byId = new Map<string, SeoIssue>();
    for (const row of rows) {
      if (!row.locale) continue;
      const record = seoBy.get(`${kind}:${row.id}:${row.locale}`);
      const problems: string[] = [];
      const description = record?.description || row.summary || "";
      const title = record?.title || row.title || "";

      if (!title.trim()) problems.push(`No ${row.locale.toUpperCase()} title`);
      if (!description.trim()) problems.push(`No ${row.locale.toUpperCase()} description`);
      else if (description.length > 158) {
        problems.push(`${row.locale.toUpperCase()} description over 158 characters`);
      }
      if (title.length > 60) problems.push(`${row.locale.toUpperCase()} title over 60 characters`);
      if (record?.noIndex) problems.push(`${row.locale.toUpperCase()} set to no-index`);

      if (problems.length === 0) continue;
      const existing = byId.get(row.id);
      if (existing) existing.problems.push(...problems);
      else {
        byId.set(row.id, {
          kind,
          id: row.id,
          slug: row.slug,
          title: row.title ?? row.slug,
          problems,
        });
      }
    }
    return [...byId.values()];
  }

  return [...collect("project", projectRows), ...collect("post", postRows)];
}
