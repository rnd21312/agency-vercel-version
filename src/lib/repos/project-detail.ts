import "server-only";

import { and, asc, eq, isNull, or, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  clients,
  hashtags,
  mediaAssets,
  projectHashtags,
  projectMedia,
  projectSections,
  projectServices,
  projectTags,
  projectTranslations,
  projectViews,
  projects,
  serviceTranslations,
  services,
  tags,
} from "@/db";
import type { Locale } from "@/lib/i18n";

/**
 * Single-project queries for the portfolio viewer.
 */

export type ProjectMediaItem = {
  id: string;
  url: string;
  kind: "image" | "video" | "document" | "other";
  mimeType: string;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
  focalX: number;
  focalY: number;
  posterUrl: string | null;
  durationSeconds: number | null;
};

export type ProjectDetail = {
  id: string;
  slug: string;
  status: string;
  title: string;
  summary: string;
  clientName: string | null;
  year: number | null;
  externalUrl: string | null;
  credits: { role: string; name: string }[];
  publishedAt: Date | null;
  updatedAt: Date;
  likeCount: number;
  bookmarkCount: number;
  commentCount: number;
  viewCount: number;
  cover: ProjectMediaItem | null;
  media: ProjectMediaItem[];
  services: { slug: string; name: string }[];
  tags: { slug: string; name: string }[];
  hashtags: { slug: string; label: string }[];
  sections: { id: string; type: string; sort: number; data: Record<string, unknown> }[];
};

function toMediaItem(
  row: typeof mediaAssets.$inferSelect,
  locale: Locale,
  posterUrl: string | null = null,
): ProjectMediaItem {
  return {
    id: row.id,
    url: row.url,
    kind: row.kind,
    mimeType: row.mimeType,
    width: row.width,
    height: row.height,
    // Empty alt is the correct fallback for an asset nobody described; it marks
    // the image decorative rather than inventing a description.
    alt: (locale === "ar" ? row.altAr : row.altEn) ?? "",
    caption: (locale === "ar" ? row.captionAr : row.captionEn) ?? "",
    focalX: row.focalX,
    focalY: row.focalY,
    posterUrl,
    durationSeconds: row.durationSeconds,
  };
}

/**
 * Loads one project for public display.
 *
 * `previewToken` is the only way to see unpublished work: it is compared
 * against the row's own token, so possessing one project's link never exposes
 * another. Without a matching token, anything not published returns null and
 * the route renders a 404.
 */
export async function getProjectDetail(options: {
  slug: string;
  locale: Locale;
  previewToken?: string | null;
}): Promise<ProjectDetail | null> {
  const { slug, locale, previewToken } = options;

  const visibility = previewToken
    ? and(eq(projects.slug, slug), eq(projects.previewToken, previewToken), isNull(projects.deletedAt))
    : and(
        eq(projects.slug, slug),
        eq(projects.status, "published"),
        isNull(projects.deletedAt),
        or(sql`${projects.publishedAt} is null`, sql`${projects.publishedAt} <= now()`),
      );

  const [row] = await db
    .select({
      project: projects,
      title: projectTranslations.title,
      summary: projectTranslations.summary,
      clientName: clients.name,
    })
    .from(projects)
    .leftJoin(
      projectTranslations,
      and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, locale)),
    )
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .where(visibility)
    .limit(1);

  if (!row) return null;
  const id = row.project.id;

  const [mediaRows, coverRows, serviceRows, tagRows, hashtagRows, sectionRows] = await Promise.all([
    db
      .select({ media: mediaAssets, sort: projectMedia.sort })
      .from(projectMedia)
      .innerJoin(mediaAssets, eq(mediaAssets.id, projectMedia.mediaId))
      .where(and(eq(projectMedia.projectId, id), isNull(mediaAssets.deletedAt)))
      .orderBy(asc(projectMedia.sort)),
    row.project.coverMediaId
      ? db.select().from(mediaAssets).where(eq(mediaAssets.id, row.project.coverMediaId)).limit(1)
      : Promise.resolve([]),
    db
      .select({ slug: services.slug, name: serviceTranslations.name })
      .from(projectServices)
      .innerJoin(services, eq(services.id, projectServices.serviceId))
      .leftJoin(
        serviceTranslations,
        and(
          eq(serviceTranslations.serviceId, services.id),
          eq(serviceTranslations.locale, locale),
        ),
      )
      .where(eq(projectServices.projectId, id))
      .orderBy(asc(services.sort)),
    db
      .select({ slug: tags.slug, nameEn: tags.nameEn, nameAr: tags.nameAr })
      .from(projectTags)
      .innerJoin(tags, eq(tags.id, projectTags.tagId))
      .where(eq(projectTags.projectId, id))
      .orderBy(asc(tags.slug)),
    db
      .select({ slug: hashtags.slug, label: hashtags.label })
      .from(projectHashtags)
      .innerJoin(hashtags, eq(hashtags.id, projectHashtags.hashtagId))
      .where(eq(projectHashtags.projectId, id))
      .orderBy(asc(hashtags.slug)),
    db
      .select()
      .from(projectSections)
      .where(eq(projectSections.projectId, id))
      .orderBy(asc(projectSections.sort)),
  ]);

  // Resolve video posters in one extra query rather than N.
  const posterIds = mediaRows.map((m) => m.media.posterMediaId).filter((x): x is string => Boolean(x));
  const posters = posterIds.length
    ? await db
        .select({ id: mediaAssets.id, url: mediaAssets.url })
        .from(mediaAssets)
        .where(sql`${mediaAssets.id} in ${posterIds}`)
    : [];
  const posterUrlById = new Map(posters.map((p) => [p.id, p.url]));

  const media = mediaRows.map((m) =>
    toMediaItem(m.media, locale, m.media.posterMediaId ? (posterUrlById.get(m.media.posterMediaId) ?? null) : null),
  );
  const cover = coverRows[0] ? toMediaItem(coverRows[0], locale) : null;

  return {
    id,
    slug: row.project.slug,
    status: row.project.status,
    title: row.title ?? row.project.slug,
    summary: row.summary ?? "",
    clientName: row.clientName,
    year: row.project.year,
    externalUrl: row.project.externalUrl,
    credits: row.project.credits ?? [],
    publishedAt: row.project.publishedAt,
    updatedAt: row.project.updatedAt,
    likeCount: row.project.likeCount,
    bookmarkCount: row.project.bookmarkCount,
    commentCount: row.project.commentCount,
    viewCount: row.project.viewCount,
    cover,
    // A project with no gallery still shows its cover, so the carousel is
    // never empty when there is something to show.
    media: media.length > 0 ? media : cover ? [cover] : [],
    services: serviceRows.map((s) => ({ slug: s.slug, name: s.name ?? s.slug })),
    tags: tagRows.map((t) => ({ slug: t.slug, name: locale === "ar" ? t.nameAr : t.nameEn })),
    hashtags: hashtagRows,
    sections: sectionRows.map((s) => ({
      id: s.id,
      type: s.type,
      sort: s.sort,
      data: s.data,
    })),
  };
}

/** Slugs of every published project, for `generateStaticParams` and sitemaps. */
export async function listPublishedProjectSlugs(): Promise<{ slug: string; updatedAt: Date }[]> {
  return db
    .select({ slug: projects.slug, updatedAt: projects.updatedAt })
    .from(projects)
    .where(
      and(
        eq(projects.status, "published"),
        isNull(projects.deletedAt),
        or(sql`${projects.publishedAt} is null`, sql`${projects.publishedAt} <= now()`),
      ),
    );
}

/**
 * Records one view, at most once per viewer per project per day.
 *
 * `viewerHash` is derived by the caller from the address and user agent with a
 * daily-rotating secret; nothing identifying is stored here. The insert is
 * `ON CONFLICT DO NOTHING`, and the counter is only incremented when a row was
 * actually created - so a refresh does not inflate the number.
 */
export async function recordProjectView(projectId: string, viewerHash: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);

  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(projectViews)
      .values({ projectId, day, viewerHash })
      .onConflictDoNothing()
      .returning({ projectId: projectViews.projectId });

    if (inserted.length === 0) return false;

    // `col = col + 1` in SQL, so concurrent viewers cannot lose an increment.
    await tx
      .update(projects)
      .set({ viewCount: sql`${projects.viewCount} + 1` })
      .where(eq(projects.id, projectId));

    return true;
  });
}
