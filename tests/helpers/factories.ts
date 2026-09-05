import { randomUUID } from "node:crypto";

import { db } from "@/db";
import {
  clients,
  hashtags,
  mediaAssets,
  projectHashtags,
  projectMedia,
  projectTags,
  projectTranslations,
  projects,
  tags,
  visitorUsers,
} from "@/db";
import type { ContentStatus } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

/** Test fixtures. Every helper returns the inserted row so tests can chain. */

let counter = 0;
const nextIndex = () => ++counter;

export async function makeMedia(overrides: Partial<typeof mediaAssets.$inferInsert> = {}) {
  const n = nextIndex();
  const [row] = await db
    .insert(mediaAssets)
    .values({
      storageKey: `test/${randomUUID()}.jpg`,
      url: `/uploads/test-${n}.jpg`,
      kind: "image",
      mimeType: "image/jpeg",
      sizeBytes: 1024,
      width: 1600,
      height: 1200,
      altEn: `Alt ${n}`,
      altAr: `بديل ${n}`,
      ...overrides,
    })
    .returning();
  return row;
}

export async function makeClient(name = `Client ${nextIndex()}`) {
  const [row] = await db
    .insert(clients)
    .values({ slug: `client-${randomUUID().slice(0, 8)}`, name })
    .returning();
  return row;
}

export async function makeTag(slug: string, nameEn = slug, nameAr = slug) {
  const [row] = await db
    .insert(tags)
    .values({ slug, nameEn, nameAr })
    .onConflictDoUpdate({ target: tags.slug, set: { nameEn } })
    .returning();
  return row;
}

export async function makeHashtag(slug: string, label = slug) {
  const [row] = await db
    .insert(hashtags)
    .values({ slug, label })
    .onConflictDoUpdate({ target: hashtags.slug, set: { label } })
    .returning();
  return row;
}

export async function makeProject(options: {
  slug?: string;
  status?: ContentStatus;
  titleEn?: string;
  titleAr?: string;
  summaryEn?: string;
  clientId?: string;
  coverMediaId?: string;
  featured?: boolean;
  explorePriority?: number;
  viewCount?: number;
  publishedAt?: Date | null;
  deletedAt?: Date | null;
  tagIds?: string[];
  hashtagIds?: string[];
  mediaIds?: string[];
} = {}) {
  const n = nextIndex();
  const slug = options.slug ?? `project-${n}`;
  const [row] = await db
    .insert(projects)
    .values({
      slug,
      status: options.status ?? "published",
      clientId: options.clientId ?? null,
      coverMediaId: options.coverMediaId ?? null,
      featured: options.featured ?? false,
      explorePriority: options.explorePriority ?? 0,
      viewCount: options.viewCount ?? 0,
      publishedAt: options.publishedAt === undefined ? new Date() : options.publishedAt,
      deletedAt: options.deletedAt ?? null,
      previewToken: randomUUID(),
    })
    .returning();

  await db.insert(projectTranslations).values([
    {
      projectId: row.id,
      locale: "en",
      title: options.titleEn ?? `Project ${n}`,
      summary: options.summaryEn ?? `Summary ${n}`,
    },
    {
      projectId: row.id,
      locale: "ar",
      title: options.titleAr ?? `مشروع ${n}`,
      summary: `ملخص ${n}`,
    },
  ]);

  for (const tagId of options.tagIds ?? []) {
    await db.insert(projectTags).values({ projectId: row.id, tagId });
  }
  for (const hashtagId of options.hashtagIds ?? []) {
    await db.insert(projectHashtags).values({ projectId: row.id, hashtagId });
  }
  for (const [i, mediaId] of (options.mediaIds ?? []).entries()) {
    await db.insert(projectMedia).values({ projectId: row.id, mediaId, sort: i });
  }

  return row;
}

export async function makeVisitor(overrides: Partial<typeof visitorUsers.$inferInsert> = {}) {
  const n = nextIndex();
  const [row] = await db
    .insert(visitorUsers)
    .values({
      email: `visitor${n}-${randomUUID().slice(0, 6)}@nawa.test`,
      name: `Visitor ${n}`,
      handle: `visitor${n}${randomUUID().slice(0, 4)}`,
      passwordHash: await hashPassword("visitor-password-1234"),
      status: "active",
      emailVerifiedAt: new Date(),
      ...overrides,
    })
    .returning();
  return row;
}
