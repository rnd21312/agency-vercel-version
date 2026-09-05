import "server-only";

import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import {
  categories,
  clients,
  hashtags,
  mediaAssets,
  projectCategories,
  projectHashtags,
  projectMedia,
  projectServices,
  projectTags,
  projectTranslations,
  projects,
  serviceTranslations,
  services,
  tags,
} from "@/db";
import type { Locale } from "@/lib/i18n";
import { decodeCursor, toPage, type Page } from "./cursor";

/**
 * Explore feed queries.
 *
 * Every query here filters to published, non-deleted projects. Draft, scheduled
 * and trashed work must never reach a public surface, so the predicate lives in
 * one place rather than being repeated (and eventually forgotten) per route.
 */

export const EXPLORE_PAGE_SIZE = 24;

export type ExploreSort = "featured" | "newest" | "oldest" | "views";

export const EXPLORE_SORTS: ExploreSort[] = ["featured", "newest", "oldest", "views"];

export function parseSort(value: unknown): ExploreSort {
  return EXPLORE_SORTS.includes(value as ExploreSort) ? (value as ExploreSort) : "featured";
}

export type ExploreFilters = {
  locale: Locale;
  q?: string;
  tag?: string;
  hashtag?: string;
  service?: string;
  category?: string;
  sort?: ExploreSort;
  cursor?: string;
  limit?: number;
};

export type ExploreTile = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  clientName: string | null;
  year: number | null;
  featured: boolean;
  publishedAt: Date | null;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  explorePriority: number;
  cover: {
    url: string;
    width: number | null;
    height: number | null;
    alt: string;
    focalX: number;
    focalY: number;
    kind: string;
  } | null;
  /** Drives the multi-media indicator without fetching every asset. */
  mediaCount: number;
  hasVideo: boolean;
};

/** The one predicate that defines "publicly visible". */
function publiclyVisible(): SQL {
  return and(
    eq(projects.status, "published"),
    isNull(projects.deletedAt),
    // A scheduled row flips to `published` by the publish job; belt and braces
    // in case a row is published with a future date.
    or(sql`${projects.publishedAt} is null`, sql`${projects.publishedAt} <= now()`),
  )!;
}

/**
 * Free-text search across the localised title and summary, the client name,
 * service names, tag names and hashtags.
 *
 * Uses trigram-free `ILIKE` matching against an indexed set of joins. For the
 * scale of an agency portfolio this is correct and predictable.
 * ponytail: swap to a generated `tsvector` column with a GIN index if the
 * catalogue ever grows past a few thousand projects.
 */
function searchPredicate(term: string, locale: Locale): SQL {
  const like = `%${term.replace(/[%_]/g, (m) => `\\${m}`)}%`;
  return or(
    sql`exists (
      select 1 from ${projectTranslations} pt
      where pt.project_id = ${projects.id}
        and (pt.title ilike ${like} or pt.summary ilike ${like})
    )`,
    sql`exists (
      select 1 from ${clients} c
      where c.id = ${projects.clientId} and c.name ilike ${like}
    )`,
    sql`exists (
      select 1 from ${projectServices} ps
      join ${serviceTranslations} st on st.service_id = ps.service_id and st.locale = ${locale}
      where ps.project_id = ${projects.id} and st.name ilike ${like}
    )`,
    sql`exists (
      select 1 from ${projectTags} ptg
      join ${tags} tg on tg.id = ptg.tag_id
      where ptg.project_id = ${projects.id}
        and (tg.name_en ilike ${like} or tg.name_ar ilike ${like} or tg.slug ilike ${like})
    )`,
    sql`exists (
      select 1 from ${projectHashtags} ph
      join ${hashtags} h on h.id = ph.hashtag_id
      where ph.project_id = ${projects.id} and h.slug ilike ${like}
    )`,
  )!;
}

/** Sort column plus direction, shared by the ORDER BY and the cursor predicate. */
function sortSpec(sort: ExploreSort) {
  switch (sort) {
    case "newest":
      return { column: projects.publishedAt, direction: "desc" as const };
    case "oldest":
      return { column: projects.publishedAt, direction: "asc" as const };
    case "views":
      return { column: projects.viewCount, direction: "desc" as const };
    case "featured":
    default:
      return { column: projects.explorePriority, direction: "desc" as const };
  }
}

export async function listExploreProjects(filters: ExploreFilters): Promise<Page<ExploreTile>> {
  const {
    locale,
    q,
    tag,
    hashtag,
    service,
    category,
    sort = "featured",
    limit = EXPLORE_PAGE_SIZE,
  } = filters;

  const conditions: SQL[] = [publiclyVisible()];

  const term = q?.trim();
  if (term) conditions.push(searchPredicate(term, locale));

  if (tag) {
    conditions.push(
      sql`exists (
        select 1 from ${projectTags} pt join ${tags} t on t.id = pt.tag_id
        where pt.project_id = ${projects.id} and t.slug = ${tag}
      )`,
    );
  }
  if (hashtag) {
    conditions.push(
      sql`exists (
        select 1 from ${projectHashtags} ph join ${hashtags} h on h.id = ph.hashtag_id
        where ph.project_id = ${projects.id} and h.slug = ${hashtag}
      )`,
    );
  }
  if (service) {
    conditions.push(
      sql`exists (
        select 1 from ${projectServices} ps join ${services} s on s.id = ps.service_id
        where ps.project_id = ${projects.id} and s.slug = ${service}
      )`,
    );
  }
  if (category) {
    conditions.push(
      sql`exists (
        select 1 from ${projectCategories} pc join ${categories} c on c.id = pc.category_id
        where pc.project_id = ${projects.id} and c.slug = ${category}
      )`,
    );
  }

  const spec = sortSpec(sort);
  const cursor = decodeCursor(filters.cursor);
  if (cursor) {
    // Keyset predicate: strictly past the previous page's last row, with the id
    // breaking ties so equal sort values cannot repeat or be skipped.
    //
    // Cursors travel through a URL as JSON, so a timestamp arrives as an ISO
    // string. Drizzle's timestamp mapper expects a Date, so coerce it back
    // before binding; numeric sorts pass through untouched.
    const isTimestampSort = sort === "newest" || sort === "oldest";
    const value =
      isTimestampSort && typeof cursor.value === "string" ? new Date(cursor.value) : cursor.value;
    const compare = spec.direction === "desc" ? lt : gt;
    conditions.push(
      or(
        compare(spec.column, value as never),
        and(eq(spec.column, value as never), gt(projects.id, cursor.id)),
      )!,
    );
  }

  const order =
    spec.direction === "desc"
      ? [desc(spec.column), asc(projects.id)]
      : [asc(spec.column), asc(projects.id)];

  // `featured` puts genuinely featured work first, then priority, then recency.
  const orderBy =
    sort === "featured"
      ? [desc(projects.featured), desc(projects.explorePriority), desc(projects.publishedAt), asc(projects.id)]
      : order;

  const rows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      featured: projects.featured,
      year: projects.year,
      publishedAt: projects.publishedAt,
      viewCount: projects.viewCount,
      likeCount: projects.likeCount,
      commentCount: projects.commentCount,
      explorePriority: projects.explorePriority,
      title: projectTranslations.title,
      summary: projectTranslations.summary,
      clientName: clients.name,
      coverUrl: mediaAssets.url,
      coverWidth: mediaAssets.width,
      coverHeight: mediaAssets.height,
      coverKind: mediaAssets.kind,
      coverAltEn: mediaAssets.altEn,
      coverAltAr: mediaAssets.altAr,
      focalX: mediaAssets.focalX,
      focalY: mediaAssets.focalY,
      mediaCount: sql<number>`(
        select count(*)::int from ${projectMedia} pm where pm.project_id = ${projects.id}
      )`,
      hasVideo: sql<boolean>`exists (
        select 1 from ${projectMedia} pm
        join ${mediaAssets} m on m.id = pm.media_id
        where pm.project_id = ${projects.id} and m.kind = 'video'
      )`,
    })
    .from(projects)
    .leftJoin(
      projectTranslations,
      and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, locale)),
    )
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, projects.coverMediaId))
    .where(and(...conditions))
    .orderBy(...orderBy)
    // One extra row tells us whether a next page exists, without a COUNT.
    .limit(limit + 1);

  return toPage(
    rows.map(
      (r): ExploreTile => ({
        id: r.id,
        slug: r.slug,
        title: r.title ?? r.slug,
        summary: r.summary ?? "",
        clientName: r.clientName,
        year: r.year,
        featured: r.featured,
        publishedAt: r.publishedAt,
        viewCount: r.viewCount,
        likeCount: r.likeCount,
        commentCount: r.commentCount,
        explorePriority: r.explorePriority,
        cover: r.coverUrl
          ? {
              url: r.coverUrl,
              width: r.coverWidth,
              height: r.coverHeight,
              kind: r.coverKind ?? "image",
              // Decorative fallback: an empty alt is correct when no author has
              // written one, rather than inventing a description.
              alt: (locale === "ar" ? r.coverAltAr : r.coverAltEn) ?? "",
              focalX: r.focalX ?? 0.5,
              focalY: r.focalY ?? 0.5,
            }
          : null,
        mediaCount: Number(r.mediaCount ?? 0),
        hasVideo: Boolean(r.hasVideo),
      }),
    ),
    limit,
    (row) => ({
      id: row.id,
      value:
        sort === "views"
          ? row.viewCount
          : sort === "featured"
            ? row.explorePriority
            : (row.publishedAt?.toISOString() ?? null),
    }),
  );
}

/** Tags ranked by how many published projects actually use them. */
export async function listTrendingTags(locale: Locale, limit = 12) {
  const rows = await db
    .select({
      slug: tags.slug,
      name: locale === "ar" ? tags.nameAr : tags.nameEn,
      count: sql<number>`count(${projectTags.projectId})::int`,
    })
    .from(tags)
    .innerJoin(projectTags, eq(projectTags.tagId, tags.id))
    .innerJoin(projects, eq(projects.id, projectTags.projectId))
    .where(publiclyVisible())
    .groupBy(tags.slug, tags.nameAr, tags.nameEn)
    .orderBy(sql`count(${projectTags.projectId}) desc`, asc(tags.slug))
    .limit(limit);
  return rows.filter((r) => r.count > 0);
}

/** Hashtags ranked by real usage on published work. */
export async function listTrendingHashtags(limit = 12) {
  return db
    .select({
      slug: hashtags.slug,
      label: hashtags.label,
      count: sql<number>`count(${projectHashtags.projectId})::int`,
    })
    .from(hashtags)
    .innerJoin(projectHashtags, eq(projectHashtags.hashtagId, hashtags.id))
    .innerJoin(projects, eq(projects.id, projectHashtags.projectId))
    .where(publiclyVisible())
    .groupBy(hashtags.slug, hashtags.label)
    .orderBy(sql`count(${projectHashtags.projectId}) desc`, asc(hashtags.slug))
    .limit(limit);
}

/**
 * Search suggestions for the Explore search field: matching project titles,
 * client names, tags and hashtags, capped so the dropdown stays usable.
 */
export async function searchSuggestions(term: string, locale: Locale, limit = 8) {
  const q = term.trim();
  if (q.length < 2) return { projects: [], tags: [], hashtags: [] };
  const like = `%${q.replace(/[%_]/g, (m) => `\\${m}`)}%`;

  const [projectRows, tagRows, hashtagRows] = await Promise.all([
    db
      .select({ slug: projects.slug, title: projectTranslations.title })
      .from(projects)
      .innerJoin(
        projectTranslations,
        and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, locale)),
      )
      .where(and(publiclyVisible(), sql`${projectTranslations.title} ilike ${like}`))
      .limit(limit),
    db
      .select({ slug: tags.slug, name: locale === "ar" ? tags.nameAr : tags.nameEn })
      .from(tags)
      .where(or(sql`${tags.nameEn} ilike ${like}`, sql`${tags.nameAr} ilike ${like}`))
      .limit(limit),
    db
      .select({ slug: hashtags.slug, label: hashtags.label })
      .from(hashtags)
      .where(sql`${hashtags.slug} ilike ${like}`)
      .orderBy(desc(hashtags.usageCount))
      .limit(limit),
  ]);

  return { projects: projectRows, tags: tagRows, hashtags: hashtagRows };
}

/**
 * Related projects: prefers work sharing tags or services with the given
 * project, then falls back to recent work so the rail is never empty.
 */
export async function listRelatedProjects(
  projectId: string,
  locale: Locale,
  limit = 6,
): Promise<ExploreTile[]> {
  const related = await db
    .select({
      id: projects.id,
      score: sql<number>`(
        (select count(*) from ${projectTags} a
           join ${projectTags} b on b.tag_id = a.tag_id
          where a.project_id = ${projects.id} and b.project_id = ${projectId})
        +
        (select count(*) from ${projectServices} a
           join ${projectServices} b on b.service_id = a.service_id
          where a.project_id = ${projects.id} and b.project_id = ${projectId})
      )::int`,
    })
    .from(projects)
    .where(and(publiclyVisible(), sql`${projects.id} <> ${projectId}`))
    .orderBy(sql`2 desc`, desc(projects.publishedAt))
    .limit(limit);

  const ids = related.map((r) => r.id);
  if (ids.length === 0) return [];

  const page = await listExploreProjects({ locale, limit });
  const byId = new Map(page.items.map((item) => [item.id, item]));
  const ordered = ids.map((id) => byId.get(id)).filter((x): x is ExploreTile => Boolean(x));

  // Fall back to the newest work when nothing shares a tag or service.
  if (ordered.length > 0) return ordered;
  return page.items.filter((item) => item.id !== projectId).slice(0, limit);
}

/** Distinct filter values for the Explore filter chips. */
export async function listExploreFacets(locale: Locale) {
  const [tagRows, serviceRows] = await Promise.all([
    listTrendingTags(locale, 20),
    db
      .select({ slug: services.slug, name: serviceTranslations.name })
      .from(services)
      .innerJoin(
        serviceTranslations,
        and(
          eq(serviceTranslations.serviceId, services.id),
          eq(serviceTranslations.locale, locale),
        ),
      )
      .where(eq(services.active, true))
      .orderBy(asc(services.sort)),
  ]);
  return { tags: tagRows, services: serviceRows };
}

/** Used by tag/hashtag landing pages to 404 on an unknown slug. */
export async function tagExists(slug: string): Promise<boolean> {
  const [row] = await db.select({ slug: tags.slug }).from(tags).where(eq(tags.slug, slug)).limit(1);
  return Boolean(row);
}

export async function hashtagExists(slug: string): Promise<boolean> {
  const [row] = await db
    .select({ slug: hashtags.slug })
    .from(hashtags)
    .where(eq(hashtags.slug, slug))
    .limit(1);
  return Boolean(row);
}

export { inArray };
