import "server-only";

import { and, asc, desc, eq, isNull, ne, or, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import {
  categories,
  mediaAssets,
  postSections,
  postTags,
  postTranslations,
  posts,
  tags,
  users,
} from "@/db";
import { postHashtags, hashtags } from "@/db/schema-discovery";
import type { Locale } from "@/lib/i18n";

/**
 * Blog queries.
 *
 * The archive is intentionally conventional - page numbers, categories, tags,
 * authors - because readers arrive from search and links, not from browsing a
 * feed. Explore carries the visual, discovery-led model; the blog carries
 * long-form reading.
 */

export const POSTS_PER_PAGE = 9;

export type BlogSort = "newest" | "oldest";

export type PostCard = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: Date | null;
  readingMinutes: number;
  featured: boolean;
  authorName: string | null;
  category: { slug: string; name: string } | null;
  cover: { url: string; alt: string; width: number | null; height: number | null } | null;
};

/** The single definition of "publicly readable". */
function publiclyVisible(): SQL {
  return and(
    eq(posts.status, "published"),
    isNull(posts.deletedAt),
    or(sql`${posts.publishedAt} is null`, sql`${posts.publishedAt} <= now()`),
  )!;
}

function cardColumns(locale: Locale) {
  return {
    id: posts.id,
    slug: posts.slug,
    title: postTranslations.title,
    excerpt: postTranslations.excerpt,
    publishedAt: posts.publishedAt,
    readingMinutes: posts.readingMinutes,
    featured: posts.featured,
    authorName: users.name,
    categorySlug: categories.slug,
    categoryName: locale === "ar" ? categories.nameAr : categories.nameEn,
    coverUrl: mediaAssets.url,
    coverAlt: locale === "ar" ? mediaAssets.altAr : mediaAssets.altEn,
    coverWidth: mediaAssets.width,
    coverHeight: mediaAssets.height,
  };
}

type CardRow = {
  id: string;
  slug: string;
  title: string | null;
  excerpt: string | null;
  publishedAt: Date | null;
  readingMinutes: number;
  featured: boolean;
  authorName: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  coverUrl: string | null;
  coverAlt: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
};

function toCard(row: CardRow): PostCard {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title ?? row.slug,
    excerpt: row.excerpt ?? "",
    publishedAt: row.publishedAt,
    readingMinutes: row.readingMinutes,
    featured: row.featured,
    authorName: row.authorName,
    category: row.categorySlug ? { slug: row.categorySlug, name: row.categoryName ?? row.categorySlug } : null,
    cover: row.coverUrl
      ? {
          url: row.coverUrl,
          alt: row.coverAlt ?? "",
          width: row.coverWidth,
          height: row.coverHeight,
        }
      : null,
  };
}

export type BlogFilters = {
  locale: Locale;
  q?: string;
  category?: string;
  tag?: string;
  author?: string;
  sort?: BlogSort;
  page?: number;
  perPage?: number;
};

export async function listPosts(filters: BlogFilters): Promise<{
  items: PostCard[];
  total: number;
  page: number;
  totalPages: number;
}> {
  const { locale, q, category, tag, author, sort = "newest" } = filters;
  const perPage = filters.perPage ?? POSTS_PER_PAGE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [publiclyVisible()];

  const term = q?.trim();
  if (term) {
    const like = `%${term.replace(/[%_]/g, (m) => `\\${m}`)}%`;
    conditions.push(
      or(
        sql`exists (
          select 1 from ${postTranslations} pt
          where pt.post_id = ${posts.id}
            and (pt.title ilike ${like} or pt.excerpt ilike ${like})
        )`,
        sql`exists (
          select 1 from ${postSections} ps
          where ps.post_id = ${posts.id} and ps.data::text ilike ${like}
        )`,
      )!,
    );
  }

  if (category) {
    conditions.push(
      sql`exists (
        select 1 from ${categories} c
        where c.id = ${posts.categoryId} and c.slug = ${category}
      )`,
    );
  }
  if (tag) {
    conditions.push(
      sql`exists (
        select 1 from ${postTags} pt join ${tags} t on t.id = pt.tag_id
        where pt.post_id = ${posts.id} and t.slug = ${tag}
      )`,
    );
  }
  if (author) {
    conditions.push(
      sql`exists (
        select 1 from ${users} u where u.id = ${posts.authorId} and lower(u.name) = ${author.toLowerCase()}
      )`,
    );
  }

  const where = and(...conditions);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(posts)
    .where(where);
  const total = Number(countRow?.total ?? 0);

  const rows = await db
    .select(cardColumns(locale))
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(where)
    .orderBy(
      sort === "oldest" ? asc(posts.publishedAt) : desc(posts.publishedAt),
      asc(posts.id),
    )
    .limit(perPage)
    .offset((page - 1) * perPage);

  return {
    items: rows.map(toCard),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** The single most recent featured post, used for the archive hero. */
export async function getFeaturedPost(locale: Locale): Promise<PostCard | null> {
  const [row] = await db
    .select(cardColumns(locale))
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(and(publiclyVisible(), eq(posts.featured, true)))
    .orderBy(desc(posts.publishedAt))
    .limit(1);

  return row ? toCard(row) : null;
}

export type PostDetail = PostCard & {
  updatedAt: Date;
  tags: { slug: string; name: string }[];
  hashtags: { slug: string; label: string }[];
  sections: { id: string; type: string; sort: number; data: Record<string, unknown> }[];
  status: string;
};

export async function getPost(options: {
  slug: string;
  locale: Locale;
  previewToken?: string | null;
}): Promise<PostDetail | null> {
  const { slug, locale, previewToken } = options;

  const visibility = previewToken
    ? and(eq(posts.slug, slug), eq(posts.previewToken, previewToken), isNull(posts.deletedAt))
    : and(eq(posts.slug, slug), publiclyVisible());

  const [row] = await db
    .select({ ...cardColumns(locale), updatedAt: posts.updatedAt, status: posts.status })
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(visibility)
    .limit(1);

  if (!row) return null;

  const [tagRows, hashtagRows, sectionRows] = await Promise.all([
    db
      .select({ slug: tags.slug, nameEn: tags.nameEn, nameAr: tags.nameAr })
      .from(postTags)
      .innerJoin(tags, eq(tags.id, postTags.tagId))
      .where(eq(postTags.postId, row.id)),
    db
      .select({ slug: hashtags.slug, label: hashtags.label })
      .from(postHashtags)
      .innerJoin(hashtags, eq(hashtags.id, postHashtags.hashtagId))
      .where(eq(postHashtags.postId, row.id)),
    db
      .select()
      .from(postSections)
      .where(eq(postSections.postId, row.id))
      .orderBy(asc(postSections.sort)),
  ]);

  return {
    ...toCard(row),
    updatedAt: row.updatedAt,
    status: row.status,
    tags: tagRows.map((t) => ({ slug: t.slug, name: locale === "ar" ? t.nameAr : t.nameEn })),
    hashtags: hashtagRows,
    sections: sectionRows.map((s) => ({ id: s.id, type: s.type, sort: s.sort, data: s.data })),
  };
}

/** Previous and next by publication date, for in-article navigation. */
export async function getAdjacentPosts(
  postId: string,
  publishedAt: Date | null,
  locale: Locale,
): Promise<{ previous: PostCard | null; next: PostCard | null }> {
  if (!publishedAt) return { previous: null, next: null };

  const base = (comparison: SQL, order: "asc" | "desc") =>
    db
      .select(cardColumns(locale))
      .from(posts)
      .leftJoin(
        postTranslations,
        and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
      )
      .leftJoin(users, eq(users.id, posts.authorId))
      .leftJoin(categories, eq(categories.id, posts.categoryId))
      .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
      .where(and(publiclyVisible(), ne(posts.id, postId), comparison))
      .orderBy(order === "asc" ? asc(posts.publishedAt) : desc(posts.publishedAt))
      .limit(1);

  const [previousRows, nextRows] = await Promise.all([
    base(sql`${posts.publishedAt} < ${publishedAt}`, "desc"),
    base(sql`${posts.publishedAt} > ${publishedAt}`, "asc"),
  ]);

  return {
    previous: previousRows[0] ? toCard(previousRows[0]) : null,
    next: nextRows[0] ? toCard(nextRows[0]) : null,
  };
}

/** Posts sharing a category or tag, falling back to recent posts. */
export async function listRelatedPosts(
  postId: string,
  categoryId: string | null,
  locale: Locale,
  limit = 3,
): Promise<PostCard[]> {
  const rows = await db
    .select(cardColumns(locale))
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(and(publiclyVisible(), ne(posts.id, postId)))
    .orderBy(
      // Same category first, then most recent.
      sql`case when ${posts.categoryId} = ${categoryId} then 0 else 1 end`,
      desc(posts.publishedAt),
    )
    .limit(limit);

  return rows.map(toCard);
}

/** Categories that actually have published posts, with counts. */
export async function listPostCategories(locale: Locale) {
  return db
    .select({
      slug: categories.slug,
      name: locale === "ar" ? categories.nameAr : categories.nameEn,
      count: sql<number>`count(${posts.id})::int`,
    })
    .from(categories)
    .innerJoin(posts, eq(posts.categoryId, categories.id))
    .where(and(eq(categories.kind, "post"), publiclyVisible()))
    .groupBy(categories.slug, categories.nameAr, categories.nameEn)
    .orderBy(asc(categories.slug));
}

export async function listPostTags(locale: Locale) {
  return db
    .select({
      slug: tags.slug,
      name: locale === "ar" ? tags.nameAr : tags.nameEn,
      count: sql<number>`count(${posts.id})::int`,
    })
    .from(tags)
    .innerJoin(postTags, eq(postTags.tagId, tags.id))
    .innerJoin(posts, eq(posts.id, postTags.postId))
    .where(publiclyVisible())
    .groupBy(tags.slug, tags.nameAr, tags.nameEn)
    .orderBy(asc(tags.slug));
}

export async function listPostAuthors() {
  return db
    .select({ name: users.name, count: sql<number>`count(${posts.id})::int` })
    .from(users)
    .innerJoin(posts, eq(posts.authorId, users.id))
    .where(publiclyVisible())
    .groupBy(users.name)
    .orderBy(asc(users.name));
}

/** Every published post, for the sitemap and the RSS feed. */
export async function listPublishedPosts(locale: Locale): Promise<PostCard[]> {
  const rows = await db
    .select(cardColumns(locale))
    .from(posts)
    .leftJoin(
      postTranslations,
      and(eq(postTranslations.postId, posts.id), eq(postTranslations.locale, locale)),
    )
    .leftJoin(users, eq(users.id, posts.authorId))
    .leftJoin(categories, eq(categories.id, posts.categoryId))
    .leftJoin(mediaAssets, eq(mediaAssets.id, posts.coverMediaId))
    .where(publiclyVisible())
    .orderBy(desc(posts.publishedAt));
  return rows.map(toCard);
}
