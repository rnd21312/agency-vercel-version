import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, isNull, ne, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import {
  categories,
  mediaAssets,
  postSections,
  postTags,
  postTranslations,
  posts,
  revisions,
  seoRecords,
  tags,
  users,
  type ContentStatus,
} from "@/db/schema";
import { hashtags, postHashtags } from "@/db/schema-discovery";
import { hashtagLabel, normalizeHashtag, readingMinutes, uniqueSlug } from "@/lib/slug";
import type { Locale } from "@/lib/i18n";

/** Dashboard-side post queries and mutations. Authorisation happens in actions. */

export const ADMIN_PAGE_SIZE = 20;

export type AdminPostRow = {
  id: string;
  slug: string;
  status: ContentStatus;
  title: string;
  authorName: string | null;
  authorId: string | null;
  categoryName: string | null;
  featured: boolean;
  readingMinutes: number;
  publishedAt: Date | null;
  scheduledFor: Date | null;
  updatedAt: Date;
  deletedAt: Date | null;
  coverUrl: string | null;
};

export async function listAdminPosts(filters: {
  locale: Locale;
  q?: string;
  status?: ContentStatus | "all";
  view?: "active" | "trash";
  /** Set for the Author role, which may only manage its own posts. */
  authorId?: string;
  sort?: "recent" | "oldest" | "title";
  page?: number;
  perPage?: number;
}) {
  const { locale, q, status = "all", view = "active", authorId, sort = "recent" } = filters;
  const perPage = filters.perPage ?? ADMIN_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [
    view === "trash" ? isNotNull(posts.deletedAt) : isNull(posts.deletedAt),
  ];
  if (status !== "all") conditions.push(eq(posts.status, status));
  if (authorId) conditions.push(eq(posts.authorId, authorId));
  if (q?.trim()) {
    const like = `%${q.trim().replace(/[%_]/g, (m) => `\\${m}`)}%`;
    conditions.push(
      sql`(${posts.slug} ilike ${like} or exists (
        select 1 from ${postTranslations} pt
        where pt.post_id = ${posts.id} and pt.title ilike ${like}
      ))`,
    );
  }

  const where = and(...conditions);
  const [countRow] = await db.select({ total: sql<number>`count(*)::int` }).from(posts).where(where);

  const orderBy =
    sort === "title"
      ? [asc(postTranslations.title)]
      : sort === "oldest"
        ? [asc(posts.updatedAt)]
        : [desc(posts.updatedAt)];

  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      status: posts.status,
      title: postTranslations.title,
      authorName: users.name,
      authorId: posts.authorId,
      categoryName: locale === "ar" ? categories.nameAr : categories.nameEn,
      featured: posts.featured,
      readingMinutes: posts.readingMinutes,
      publishedAt: posts.publishedAt,
      scheduledFor: posts.scheduledFor,
      updatedAt: posts.updatedAt,
      deletedAt: posts.deletedAt,
      coverUrl: mediaAssets.url,
    })
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(where)
    .orderBy(...orderBy)
    .limit(perPage)
    .offset((page - 1) * perPage);

  const total = Number(countRow?.total ?? 0);
  return {
    items: rows.map((r): AdminPostRow => ({ ...r, title: r.title ?? r.slug })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function countPostsByStatus(authorId?: string) {
  const base = authorId ? and(isNull(posts.deletedAt), eq(posts.authorId, authorId)) : isNull(posts.deletedAt);
  const rows = await db
    .select({ status: posts.status, count: sql<number>`count(*)::int` })
    .from(posts)
    .where(base)
    .groupBy(posts.status);
  const [trashRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(posts)
    .where(isNotNull(posts.deletedAt));
  return {
    byStatus: Object.fromEntries(rows.map((r) => [r.status, r.count])) as Partial<
      Record<ContentStatus, number>
    >,
    trash: Number(trashRow?.count ?? 0),
  };
}

export async function getPostForEditor(id: string) {
  const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
  if (!post) return null;

  const [translations, sections, tagRows, hashtagRows, seo] = await Promise.all([
    db.select().from(postTranslations).where(eq(postTranslations.postId, id)),
    db.select().from(postSections).where(eq(postSections.postId, id)).orderBy(asc(postSections.sort)),
    db.select({ tagId: postTags.tagId }).from(postTags).where(eq(postTags.postId, id)),
    db
      .select({ slug: hashtags.slug, label: hashtags.label })
      .from(postHashtags)
      .innerJoin(hashtags, eq(hashtags.id, postHashtags.hashtagId))
      .where(eq(postHashtags.postId, id)),
    db.select().from(seoRecords).where(and(eq(seoRecords.entityType, "post"), eq(seoRecords.entityId, id))),
  ]);

  const cover = post.coverMediaId
    ? (await db.select().from(mediaAssets).where(eq(mediaAssets.id, post.coverMediaId)).limit(1))[0]
    : null;

  return {
    post,
    cover: cover ?? null,
    translations: {
      en: translations.find((t) => t.locale === "en") ?? null,
      ar: translations.find((t) => t.locale === "ar") ?? null,
    },
    /** Body HTML per locale, extracted from the single rich-text block. */
    body: {
      en: bodyFrom(sections, "en"),
      ar: bodyFrom(sections, "ar"),
    },
    sections,
    tagIds: tagRows.map((r) => r.tagId),
    hashtags: hashtagRows,
    seo: {
      en: seo.find((s) => s.locale === "en") ?? null,
      ar: seo.find((s) => s.locale === "ar") ?? null,
    },
  };
}

function bodyFrom(
  sections: (typeof postSections.$inferSelect)[],
  locale: Locale,
): string {
  const rich = sections.find((s) => s.type === "richText");
  const data = rich?.data as Record<string, { html?: string }> | undefined;
  return data?.[locale]?.html ?? "";
}

export async function takenPostSlugs(exceptId?: string): Promise<string[]> {
  const rows = await db
    .select({ slug: posts.slug })
    .from(posts)
    .where(exceptId ? ne(posts.id, exceptId) : undefined);
  return rows.map((r) => r.slug);
}

export async function createPost(input: {
  slug: string;
  titleEn: string;
  titleAr: string;
  userId: string;
}): Promise<string> {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ slug: posts.slug }).from(posts);
    const slug = uniqueSlug(input.slug, existing.map((r) => r.slug));
    const [row] = await tx
      .insert(posts)
      .values({
        slug,
        status: "draft",
        authorId: input.userId,
        previewToken: randomUUID(),
        createdBy: input.userId,
        updatedBy: input.userId,
      })
      .returning();
    await tx.insert(postTranslations).values([
      { postId: row.id, locale: "en", title: input.titleEn, excerpt: "" },
      { postId: row.id, locale: "ar", title: input.titleAr, excerpt: "" },
    ]);
    return row.id;
  });
}

export type PostInput = {
  slug: string;
  authorId: string | null;
  categoryId: string | null;
  coverMediaId: string | null;
  featured: boolean;
  translations: Record<Locale, { title: string; excerpt: string; body: string }>;
  tagIds: string[];
  hashtags: string[];
  seo: Record<
    Locale,
    {
      title: string | null;
      description: string | null;
      noIndex: boolean;
      ogMediaId: string | null;
      canonicalUrl: string | null;
    }
  >;
};

export async function savePost(id: string, input: PostInput, userId: string): Promise<void> {
  await db.transaction(async (tx) => {
    // Reading time is derived from the English body: it is a reading aid, not
    // editable data, so it can never drift from the content it describes.
    const minutes = readingMinutes(input.translations.en.body || input.translations.ar.body);

    await tx
      .update(posts)
      .set({
        slug: input.slug,
        authorId: input.authorId,
        categoryId: input.categoryId,
        coverMediaId: input.coverMediaId,
        featured: input.featured,
        readingMinutes: minutes,
        updatedBy: userId,
        updatedAt: new Date(),
      })
      .where(eq(posts.id, id));

    for (const locale of ["en", "ar"] as const) {
      const t = input.translations[locale];
      await tx
        .insert(postTranslations)
        .values({ postId: id, locale, title: t.title, excerpt: t.excerpt })
        .onConflictDoUpdate({
          target: [postTranslations.postId, postTranslations.locale],
          set: { title: t.title, excerpt: t.excerpt },
        });
    }

    // One rich-text block holds both locales, so ordering is shared and a body
    // can never exist in only one language.
    await tx.delete(postSections).where(eq(postSections.postId, id));
    await tx.insert(postSections).values({
      postId: id,
      type: "richText",
      sort: 0,
      data: {
        en: { html: input.translations.en.body },
        ar: { html: input.translations.ar.body },
      },
    });

    await tx.delete(postTags).where(eq(postTags.postId, id));
    if (input.tagIds.length > 0) {
      await tx.insert(postTags).values(input.tagIds.map((tagId) => ({ postId: id, tagId })));
    }

    await tx.delete(postHashtags).where(eq(postHashtags.postId, id));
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
      await tx.insert(postHashtags).values({ postId: id, hashtagId: tag.id });
    }

    for (const locale of ["en", "ar"] as const) {
      const seo = input.seo[locale];
      await tx
        .insert(seoRecords)
        .values({
          entityType: "post",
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

export async function snapshotPost(id: string, userId: string, label: string): Promise<void> {
  const data = await getPostForEditor(id);
  if (!data) return;
  await db.insert(revisions).values({
    entityType: "post",
    entityId: id,
    label,
    snapshot: data as unknown as Record<string, unknown>,
    createdBy: userId,
  });
}

export async function listPostRevisions(id: string) {
  return db
    .select({
      id: revisions.id,
      label: revisions.label,
      createdAt: revisions.createdAt,
      authorName: users.name,
    })
    .from(revisions)
    .leftJoin(users, eq(users.id, revisions.createdBy))
    .where(and(eq(revisions.entityType, "post"), eq(revisions.entityId, id)))
    .orderBy(desc(revisions.createdAt))
    .limit(30);
}

export async function setPostStatus(
  id: string,
  change: { status: ContentStatus; publishedAt?: Date | null; scheduledFor?: Date | null },
  userId: string,
): Promise<void> {
  await db
    .update(posts)
    .set({
      status: change.status,
      publishedAt: change.publishedAt !== undefined ? change.publishedAt : undefined,
      scheduledFor: change.scheduledFor !== undefined ? change.scheduledFor : undefined,
      updatedBy: userId,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id));
}

export async function trashPost(id: string, userId: string) {
  await db
    .update(posts)
    .set({ status: "trashed", deletedAt: new Date(), updatedBy: userId, updatedAt: new Date() })
    .where(eq(posts.id, id));
}

export async function restorePost(id: string, userId: string) {
  await db
    .update(posts)
    .set({ status: "draft", deletedAt: null, updatedBy: userId, updatedAt: new Date() })
    .where(eq(posts.id, id));
}

export async function purgePost(id: string) {
  await db.delete(posts).where(eq(posts.id, id));
}

export async function duplicatePost(id: string, userId: string): Promise<string | null> {
  const source = await getPostForEditor(id);
  if (!source) return null;

  return db.transaction(async (tx) => {
    const existing = await tx.select({ slug: posts.slug }).from(posts);
    const slug = uniqueSlug(`${source.post.slug}-copy`, existing.map((r) => r.slug));
    const [row] = await tx
      .insert(posts)
      .values({
        slug,
        status: "draft",
        authorId: userId,
        categoryId: source.post.categoryId,
        coverMediaId: source.post.coverMediaId,
        featured: false,
        readingMinutes: source.post.readingMinutes,
        previewToken: randomUUID(),
        createdBy: userId,
        updatedBy: userId,
      })
      .returning();

    for (const locale of ["en", "ar"] as const) {
      const t = source.translations[locale];
      await tx.insert(postTranslations).values({
        postId: row.id,
        locale,
        title: t ? `${t.title} (copy)` : slug,
        excerpt: t?.excerpt ?? "",
      });
    }
    if (source.sections.length > 0) {
      await tx.insert(postSections).values(
        source.sections.map((s) => ({ postId: row.id, type: s.type, sort: s.sort, data: s.data })),
      );
    }
    if (source.tagIds.length > 0) {
      await tx.insert(postTags).values(source.tagIds.map((tagId) => ({ postId: row.id, tagId })));
    }
    return row.id;
  });
}

export async function postEditorOptions(locale: Locale) {
  const [categoryRows, tagRows, authorRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: locale === "ar" ? categories.nameAr : categories.nameEn,
      })
      .from(categories)
      .where(eq(categories.kind, "post"))
      .orderBy(asc(categories.sort)),
    db
      .select({ id: tags.id, slug: tags.slug, name: locale === "ar" ? tags.nameAr : tags.nameEn })
      .from(tags)
      .orderBy(asc(tags.slug)),
    db.select({ id: users.id, name: users.name }).from(users).orderBy(asc(users.name)),
  ]);
  return { categories: categoryRows, tags: tagRows, authors: authorRows };
}

export async function publishDuePosts(): Promise<number> {
  const due = await db
    .select({ id: posts.id })
    .from(posts)
    .where(
      and(eq(posts.status, "scheduled"), isNotNull(posts.scheduledFor), sql`${posts.scheduledFor} <= now()`),
    );
  if (due.length === 0) return 0;
  await db
    .update(posts)
    .set({ status: "published", publishedAt: new Date(), scheduledFor: null })
    .where(inArray(posts.id, due.map((r) => r.id)));
  return due.length;
}
