import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import {
  clients,
  mediaAssets,
  projectCategories,
  projectMedia,
  projectSections,
  projectServices,
  projectTags,
  projectTranslations,
  projects,
  revisions,
  seoRecords,
  tags,
  users,
  type ContentStatus,
} from "@/db/schema";
import { hashtags, projectHashtags } from "@/db/schema-discovery";
import { normalizeHashtag, hashtagLabel, uniqueSlug } from "@/lib/slug";
import type { Locale } from "@/lib/i18n";

/**
 * Dashboard-side project queries and mutations.
 *
 * Unlike the public repository, these see every status. Authorisation is the
 * caller's responsibility - every server action calls `requirePermission`
 * before reaching this layer - so these functions stay pure data access and
 * remain straightforward to test.
 */

export type AdminProjectRow = {
  id: string;
  slug: string;
  status: ContentStatus;
  title: string;
  clientName: string | null;
  year: number | null;
  featured: boolean;
  sort: number;
  explorePriority: number;
  publishedAt: Date | null;
  scheduledFor: Date | null;
  updatedAt: Date;
  deletedAt: Date | null;
  coverUrl: string | null;
  viewCount: number;
  updatedByName: string | null;
};

export type ProjectListFilters = {
  locale: Locale;
  q?: string;
  status?: ContentStatus | "all";
  /** `trash` shows soft-deleted rows, which are hidden from every other view. */
  view?: "active" | "trash";
  sort?: "recent" | "oldest" | "title" | "order";
  page?: number;
  perPage?: number;
};

export const ADMIN_PAGE_SIZE = 20;

export async function listAdminProjects(filters: ProjectListFilters) {
  const { locale, q, status = "all", view = "active", sort = "recent" } = filters;
  const perPage = filters.perPage ?? ADMIN_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [
    view === "trash" ? isNotNull(projects.deletedAt) : isNull(projects.deletedAt),
  ];
  if (status !== "all") conditions.push(eq(projects.status, status));
  if (q?.trim()) {
    const like = `%${q.trim().replace(/[%_]/g, (m) => `\\${m}`)}%`;
    conditions.push(
      sql`(${projects.slug} ilike ${like} or exists (
        select 1 from ${projectTranslations} pt
        where pt.project_id = ${projects.id} and pt.title ilike ${like}
      ))`,
    );
  }

  const where = and(...conditions);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(projects)
    .where(where);

  const orderBy =
    sort === "title"
      ? [asc(projectTranslations.title)]
      : sort === "oldest"
        ? [asc(projects.updatedAt)]
        : sort === "order"
          ? [asc(projects.sort), desc(projects.updatedAt)]
          : [desc(projects.updatedAt)];

  const rows = await db
    .select({
      id: projects.id,
      slug: projects.slug,
      status: projects.status,
      title: projectTranslations.title,
      clientName: clients.name,
      year: projects.year,
      featured: projects.featured,
      sort: projects.sort,
      explorePriority: projects.explorePriority,
      publishedAt: projects.publishedAt,
      scheduledFor: projects.scheduledFor,
      updatedAt: projects.updatedAt,
      deletedAt: projects.deletedAt,
      coverUrl: mediaAssets.url,
      viewCount: projects.viewCount,
      updatedByName: users.name,
    })
    .from(projects)
    .leftJoin(
      projectTranslations,
      and(eq(projectTranslations.projectId, projects.id), eq(projectTranslations.locale, locale)),
    )
    .leftJoin(clients, eq(clients.id, projects.clientId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, projects.coverMediaId))
    .leftJoin(users, eq(users.id, projects.updatedBy))
    .where(where)
    .orderBy(...orderBy)
    .limit(perPage)
    .offset((page - 1) * perPage);

  const total = Number(countRow?.total ?? 0);

  return {
    items: rows.map(
      (r): AdminProjectRow => ({ ...r, title: r.title ?? r.slug }),
    ),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** Counts per status, for the dashboard filter tabs. */
export async function countProjectsByStatus() {
  const rows = await db
    .select({ status: projects.status, count: sql<number>`count(*)::int` })
    .from(projects)
    .where(isNull(projects.deletedAt))
    .groupBy(projects.status);

  const [trashRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(projects)
    .where(isNotNull(projects.deletedAt));

  return {
    byStatus: Object.fromEntries(rows.map((r) => [r.status, r.count])) as Partial<
      Record<ContentStatus, number>
    >,
    trash: Number(trashRow?.count ?? 0),
  };
}

export type ProjectEditorData = Awaited<ReturnType<typeof getProjectForEditor>>;

/** Everything the editor needs for one project, in both locales. */
export async function getProjectForEditor(id: string) {
  const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  if (!project) return null;

  const [translations, sections, media, serviceRows, tagRows, hashtagRows, categoryRows, seo] =
    await Promise.all([
      db.select().from(projectTranslations).where(eq(projectTranslations.projectId, id)),
      db
        .select()
        .from(projectSections)
        .where(eq(projectSections.projectId, id))
        .orderBy(asc(projectSections.sort)),
      db
        .select({ mediaId: projectMedia.mediaId, sort: projectMedia.sort, asset: mediaAssets })
        .from(projectMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, projectMedia.mediaId))
        .where(eq(projectMedia.projectId, id))
        .orderBy(asc(projectMedia.sort)),
      db.select({ serviceId: projectServices.serviceId }).from(projectServices).where(eq(projectServices.projectId, id)),
      db.select({ tagId: projectTags.tagId }).from(projectTags).where(eq(projectTags.projectId, id)),
      db
        .select({ slug: hashtags.slug, label: hashtags.label })
        .from(projectHashtags)
        .innerJoin(hashtags, eq(hashtags.id, projectHashtags.hashtagId))
        .where(eq(projectHashtags.projectId, id)),
      db.select({ categoryId: projectCategories.categoryId }).from(projectCategories).where(eq(projectCategories.projectId, id)),
      db.select().from(seoRecords).where(and(eq(seoRecords.entityType, "project"), eq(seoRecords.entityId, id))),
    ]);

  const cover = project.coverMediaId
    ? (await db.select().from(mediaAssets).where(eq(mediaAssets.id, project.coverMediaId)).limit(1))[0]
    : null;

  return {
    project,
    cover: cover ?? null,
    translations: {
      en: translations.find((t) => t.locale === "en") ?? null,
      ar: translations.find((t) => t.locale === "ar") ?? null,
    },
    sections,
    media,
    serviceIds: serviceRows.map((r) => r.serviceId),
    tagIds: tagRows.map((r) => r.tagId),
    categoryIds: categoryRows.map((r) => r.categoryId),
    hashtags: hashtagRows,
    seo: {
      en: seo.find((s) => s.locale === "en") ?? null,
      ar: seo.find((s) => s.locale === "ar") ?? null,
    },
  };
}

export type ProjectInput = {
  slug: string;
  clientId: string | null;
  year: number | null;
  coverMediaId: string | null;
  featured: boolean;
  explorePriority: number;
  externalUrl: string | null;
  credits: { role: string; name: string }[];
  translations: {
    en: { title: string; summary: string };
    ar: { title: string; summary: string };
  };
  sections: { type: string; data: Record<string, unknown> }[];
  mediaIds: string[];
  serviceIds: string[];
  tagIds: string[];
  categoryIds: string[];
  hashtags: string[];
  seo: Record<
    Locale,
    { title: string | null; description: string | null; noIndex: boolean; ogMediaId: string | null; canonicalUrl: string | null }
  >;
};

/** Slugs already taken, so the editor can offer a free one. */
export async function takenProjectSlugs(exceptId?: string): Promise<string[]> {
  const rows = await db
    .select({ slug: projects.slug })
    .from(projects)
    .where(exceptId ? ne(projects.id, exceptId) : undefined);
  return rows.map((r) => r.slug);
}

export async function createProject(input: {
  slug: string;
  titleEn: string;
  titleAr: string;
  userId: string;
}): Promise<string> {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ slug: projects.slug }).from(projects);
    const slug = uniqueSlug(input.slug, existing.map((r) => r.slug));

    const [row] = await tx
      .insert(projects)
      .values({
        slug,
        status: "draft",
        previewToken: randomUUID(),
        createdBy: input.userId,
        updatedBy: input.userId,
      })
      .returning();

    await tx.insert(projectTranslations).values([
      { projectId: row.id, locale: "en", title: input.titleEn, summary: "" },
      { projectId: row.id, locale: "ar", title: input.titleAr, summary: "" },
    ]);

    return row.id;
  });
}

/**
 * Saves the whole project in one transaction.
 *
 * Relations are replaced rather than diffed: the editor always submits the
 * complete set, and a delete-then-insert inside a transaction is both simpler
 * and impossible to leave half-applied.
 */
export async function saveProject(
  id: string,
  input: ProjectInput,
  userId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(projects)
      .set({
        slug: input.slug,
        clientId: input.clientId,
        year: input.year,
        coverMediaId: input.coverMediaId,
        featured: input.featured,
        explorePriority: input.explorePriority,
        externalUrl: input.externalUrl,
        credits: input.credits,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(projects.id, id));

    for (const locale of ["en", "ar"] as const) {
      const t = input.translations[locale];
      await tx
        .insert(projectTranslations)
        .values({ projectId: id, locale, title: t.title, summary: t.summary })
        .onConflictDoUpdate({
          target: [projectTranslations.projectId, projectTranslations.locale],
          set: { title: t.title, summary: t.summary },
        });
    }

    await tx.delete(projectSections).where(eq(projectSections.projectId, id));
    if (input.sections.length > 0) {
      await tx.insert(projectSections).values(
        input.sections.map((section, index) => ({
          projectId: id,
          type: section.type,
          sort: index,
          data: section.data,
        })),
      );
    }

    await tx.delete(projectMedia).where(eq(projectMedia.projectId, id));
    if (input.mediaIds.length > 0) {
      await tx.insert(projectMedia).values(
        input.mediaIds.map((mediaId, index) => ({ projectId: id, mediaId, sort: index })),
      );
    }

    await tx.delete(projectServices).where(eq(projectServices.projectId, id));
    if (input.serviceIds.length > 0) {
      await tx
        .insert(projectServices)
        .values(input.serviceIds.map((serviceId) => ({ projectId: id, serviceId })));
    }

    await tx.delete(projectTags).where(eq(projectTags.projectId, id));
    if (input.tagIds.length > 0) {
      await tx.insert(projectTags).values(input.tagIds.map((tagId) => ({ projectId: id, tagId })));
    }

    await tx.delete(projectCategories).where(eq(projectCategories.projectId, id));
    if (input.categoryIds.length > 0) {
      await tx
        .insert(projectCategories)
        .values(input.categoryIds.map((categoryId) => ({ projectId: id, categoryId })));
    }

    // Hashtags are normalised so case and spacing variants collapse to one row.
    await tx.delete(projectHashtags).where(eq(projectHashtags.projectId, id));
    const seen = new Set<string>();
    for (const raw of input.hashtags) {
      const slug = normalizeHashtag(raw);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const [tag] = await tx
        .insert(hashtags)
        .values({ slug, label: hashtagLabel(raw) || slug })
        .onConflictDoUpdate({ target: hashtags.slug, set: { updatedAt: new Date() } })
        .returning();
      await tx.insert(projectHashtags).values({ projectId: id, hashtagId: tag.id });
    }

    for (const locale of ["en", "ar"] as const) {
      const seo = input.seo[locale];
      await tx
        .insert(seoRecords)
        .values({
          entityType: "project",
          entityId: id,
          locale,
          title: seo.title,
          description: seo.description,
          noIndex: seo.noIndex,
          ogMediaId: seo.ogMediaId,
          canonicalUrl: seo.canonicalUrl,
        })
        .onConflictDoUpdate({
          target: [seoRecords.entityType, seoRecords.entityId, seoRecords.locale],
          set: {
            title: seo.title,
            description: seo.description,
            noIndex: seo.noIndex,
            ogMediaId: seo.ogMediaId,
            canonicalUrl: seo.canonicalUrl,
            updatedAt: new Date(),
          },
        });
    }
  });
}

/** Point-in-time snapshot, taken before a publish or a restore. */
export async function snapshotProject(id: string, userId: string, label: string): Promise<void> {
  const data = await getProjectForEditor(id);
  if (!data) return;
  await db.insert(revisions).values({
    entityType: "project",
    entityId: id,
    label,
    snapshot: data as unknown as Record<string, unknown>,
    createdBy: userId,
  });
}

export async function listProjectRevisions(id: string) {
  return db
    .select({
      id: revisions.id,
      label: revisions.label,
      createdAt: revisions.createdAt,
      authorName: users.name,
    })
    .from(revisions)
    .leftJoin(users, eq(users.id, revisions.createdBy))
    .where(and(eq(revisions.entityType, "project"), eq(revisions.entityId, id)))
    .orderBy(desc(revisions.createdAt))
    .limit(30);
}

export async function getRevisionSnapshot(revisionId: string) {
  const [row] = await db.select().from(revisions).where(eq(revisions.id, revisionId)).limit(1);
  return row ?? null;
}

export type StatusChange = {
  status: ContentStatus;
  publishedAt?: Date | null;
  scheduledFor?: Date | null;
};

export async function setProjectStatus(
  id: string,
  change: StatusChange,
  userId: string,
): Promise<void> {
  await db
    .update(projects)
    .set({
      status: change.status,
      publishedAt: change.publishedAt !== undefined ? change.publishedAt : undefined,
      scheduledFor: change.scheduledFor !== undefined ? change.scheduledFor : undefined,
      updatedBy: userId,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id));
}

export async function trashProject(id: string, userId: string): Promise<void> {
  await db
    .update(projects)
    .set({ status: "trashed", deletedAt: new Date(), updatedBy: userId, updatedAt: new Date() })
    .where(eq(projects.id, id));
}

export async function restoreProject(id: string, userId: string): Promise<void> {
  await db
    .update(projects)
    .set({ status: "draft", deletedAt: null, updatedBy: userId, updatedAt: new Date() })
    .where(eq(projects.id, id));
}

/** Permanent removal. Cascades clear every join row. */
export async function purgeProject(id: string): Promise<void> {
  await db.delete(projects).where(eq(projects.id, id));
}

export async function duplicateProject(id: string, userId: string): Promise<string | null> {
  const source = await getProjectForEditor(id);
  if (!source) return null;

  return db.transaction(async (tx) => {
    const existing = await tx.select({ slug: projects.slug }).from(projects);
    const slug = uniqueSlug(`${source.project.slug}-copy`, existing.map((r) => r.slug));

    const [row] = await tx
      .insert(projects)
      .values({
        slug,
        // A duplicate always starts as a draft: copying a live project should
        // never silently publish a second copy of it.
        status: "draft",
        clientId: source.project.clientId,
        year: source.project.year,
        coverMediaId: source.project.coverMediaId,
        featured: false,
        sort: source.project.sort,
        explorePriority: source.project.explorePriority,
        externalUrl: source.project.externalUrl,
        credits: source.project.credits,
        previewToken: randomUUID(),
        createdBy: userId,
        updatedBy: userId,
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const t = source.translations[locale];
      await tx.insert(projectTranslations).values({
        projectId: row.id,
        locale,
        title: t ? `${t.title} (copy)` : slug,
        summary: t?.summary ?? "",
      });
    }

    if (source.sections.length > 0) {
      await tx.insert(projectSections).values(
        source.sections.map((s) => ({
          projectId: row.id,
          type: s.type,
          sort: s.sort,
          data: s.data,
        })),
      );
    }
    if (source.media.length > 0) {
      await tx.insert(projectMedia).values(
        source.media.map((m) => ({ projectId: row.id, mediaId: m.mediaId, sort: m.sort })),
      );
    }
    if (source.serviceIds.length > 0) {
      await tx
        .insert(projectServices)
        .values(source.serviceIds.map((serviceId) => ({ projectId: row.id, serviceId })));
    }
    if (source.tagIds.length > 0) {
      await tx.insert(projectTags).values(source.tagIds.map((tagId) => ({ projectId: row.id, tagId })));
    }
    if (source.categoryIds.length > 0) {
      await tx
        .insert(projectCategories)
        .values(source.categoryIds.map((categoryId) => ({ projectId: row.id, categoryId })));
    }

    return row.id;
  });
}

/** Applies a manual ordering, used by the Explore-order screen. */
export async function reorderProjects(orderedIds: string[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [index, id] of orderedIds.entries()) {
      await tx.update(projects).set({ sort: index }).where(eq(projects.id, id));
    }
  });
}

/** Options for the editor's relation pickers. */
export async function projectEditorOptions(locale: Locale) {
  const [clientRows, serviceRows, tagRows, categoryRows] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(asc(clients.name)),
    db
      .select({ id: sql<string>`s.id`, slug: sql<string>`s.slug`, name: sql<string>`coalesce(st.name, s.slug)` })
      .from(sql`services s left join service_translations st on st.service_id = s.id and st.locale = ${locale}`)
      .orderBy(sql`s.sort`),
    db
      .select({
        id: tags.id,
        slug: tags.slug,
        name: locale === "ar" ? tags.nameAr : tags.nameEn,
      })
      .from(tags)
      .orderBy(asc(tags.slug)),
    db
      .select({
        id: sql<string>`c.id`,
        slug: sql<string>`c.slug`,
        name: sql<string>`case when ${locale} = 'ar' then c.name_ar else c.name_en end`,
      })
      .from(sql`categories c`)
      .where(sql`c.kind = 'project'`)
      .orderBy(sql`c.sort`),
  ]);

  return { clients: clientRows, services: serviceRows, tags: tagRows, categories: categoryRows };
}

/** Publishes any scheduled project whose time has arrived. */
export async function publishDueProjects(): Promise<number> {
  const due = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(
        eq(projects.status, "scheduled"),
        isNotNull(projects.scheduledFor),
        sql`${projects.scheduledFor} <= now()`,
      ),
    );
  if (due.length === 0) return 0;

  await db
    .update(projects)
    .set({ status: "published", publishedAt: new Date(), scheduledFor: null })
    .where(inArray(projects.id, due.map((r) => r.id)));

  return due.length;
}
