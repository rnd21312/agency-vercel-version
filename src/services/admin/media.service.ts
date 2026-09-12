import "server-only";

import { and, asc, desc, eq, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import sharp from "sharp";

import { db } from "@/db";
import {
  clients,
  mediaAssets,
  posts,
  projectMedia,
  projects,
  seoRecords,
  services,
  teamMembers,
  testimonials,
  type MediaKind,
} from "@/db/schema";
import {
  ALLOWED_MIME,
  MAX_UPLOAD_BYTES,
  UploadRejected,
  detectMimeType,
  safeStorageKey,
  sanitizeSvg,
  storage,
} from "@/lib/storage";

/** Media library queries, uploads and the in-use guard. */

export const MEDIA_PAGE_SIZE = 24;

function kindFor(mimeType: string): MediaKind {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType === "application/pdf") return "document";
  return "other";
}

export async function listMedia(filters: {
  q?: string;
  kind?: MediaKind | "all";
  view?: "active" | "trash";
  page?: number;
  perPage?: number;
}) {
  const { q, kind = "all", view = "active" } = filters;
  const perPage = filters.perPage ?? MEDIA_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [
    view === "trash" ? isNotNull(mediaAssets.deletedAt) : isNull(mediaAssets.deletedAt),
  ];
  if (kind !== "all") conditions.push(eq(mediaAssets.kind, kind));
  if (q?.trim()) {
    const like = `%${q.trim().replace(/[%_]/g, (m) => `\\${m}`)}%`;
    conditions.push(
      or(
        sql`${mediaAssets.storageKey} ilike ${like}`,
        sql`coalesce(${mediaAssets.altEn}, '') ilike ${like}`,
        sql`coalesce(${mediaAssets.altAr}, '') ilike ${like}`,
      )!,
    );
  }

  const where = and(...conditions);
  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(mediaAssets)
    .where(where);

  const items = await db
    .select()
    .from(mediaAssets)
    .where(where)
    .orderBy(desc(mediaAssets.createdAt))
    .limit(perPage)
    .offset((page - 1) * perPage);

  const total = Number(countRow?.total ?? 0);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getMediaAsset(id: string) {
  const [row] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  return row ?? null;
}

/**
 * Validates and stores one upload.
 *
 * Order matters: size, then declared type, then *sniffed* type, then (for SVG)
 * script stripping - each check runs before the bytes are written anywhere.
 */
export async function uploadMedia(input: {
  file: File;
  userId: string;
  altEn?: string;
  altAr?: string;
}): Promise<typeof mediaAssets.$inferSelect> {
  const { file, userId } = input;

  if (file.size === 0) throw new UploadRejected("The file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new UploadRejected(
      `File is larger than ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB.`,
    );
  }
  if (!ALLOWED_MIME[file.type]) {
    throw new UploadRejected(`Unsupported file type: ${file.type || "unknown"}.`);
  }

  let bytes = Buffer.from(await file.arrayBuffer());

  const detected = detectMimeType(bytes, file.type);
  if (!detected) throw new UploadRejected("The file contents could not be recognised.");
  if (detected !== file.type) {
    // A mismatch is the classic disguised-executable upload.
    throw new UploadRejected(
      `File contents (${detected}) do not match the declared type (${file.type}).`,
    );
  }

  if (detected === "image/svg+xml") {
    bytes = Buffer.from(sanitizeSvg(bytes.toString("utf8")), "utf8");
  }

  // Real dimensions, read from the file rather than trusted from the client.
  let width: number | null = null;
  let height: number | null = null;
  if (detected.startsWith("image/") && detected !== "image/svg+xml") {
    try {
      const meta = await sharp(bytes).metadata();
      width = meta.width ?? null;
      height = meta.height ?? null;
    } catch {
      throw new UploadRejected("The image could not be read.");
    }
  }

  const key = safeStorageKey(file.name, detected);
  const stored = await storage.put(key, bytes, detected);

  const [row] = await db
    .insert(mediaAssets)
    .values({
      storageKey: stored.storageKey,
      url: stored.url,
      kind: kindFor(detected),
      mimeType: detected,
      sizeBytes: stored.sizeBytes,
      checksum: stored.checksum,
      width,
      height,
      altEn: input.altEn ?? null,
      altAr: input.altAr ?? null,
      uploadedBy: userId,
    })
    .returning();

  return row;
}

export async function updateMediaMeta(
  id: string,
  input: {
    altEn: string | null;
    altAr: string | null;
    captionEn: string | null;
    captionAr: string | null;
    focalX: number;
    focalY: number;
  },
): Promise<void> {
  await db
    .update(mediaAssets)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(mediaAssets.id, id));
}

export type MediaUsage = { type: string; id: string; label: string };

/**
 * Everywhere an asset is referenced.
 *
 * Deleting an in-use asset would leave a broken image on a live page, so the
 * delete action refuses while this returns anything and names what to fix.
 */
export async function findMediaUsage(id: string): Promise<MediaUsage[]> {
  const [asCover, inGallery, asPostCover, asServiceCover, asTeamPhoto, asClientLogo, asPortrait, asOg] =
    await Promise.all([
      db.select({ id: projects.id, label: projects.slug }).from(projects).where(eq(projects.coverMediaId, id)),
      db
        .select({ id: projects.id, label: projects.slug })
        .from(projectMedia)
        .innerJoin(projects, eq(projects.id, projectMedia.projectId))
        .where(eq(projectMedia.mediaId, id)),
      db.select({ id: posts.id, label: posts.slug }).from(posts).where(eq(posts.coverMediaId, id)),
      db.select({ id: services.id, label: services.slug }).from(services).where(eq(services.coverMediaId, id)),
      db.select({ id: teamMembers.id, label: teamMembers.slug }).from(teamMembers).where(eq(teamMembers.photoMediaId, id)),
      db.select({ id: clients.id, label: clients.slug }).from(clients).where(eq(clients.logoMediaId, id)),
      db.select({ id: testimonials.id, label: testimonials.id }).from(testimonials).where(eq(testimonials.portraitMediaId, id)),
      db.select({ id: seoRecords.id, label: seoRecords.entityType }).from(seoRecords).where(eq(seoRecords.ogMediaId, id)),
    ]);

  return [
    ...asCover.map((r) => ({ type: "Project cover", ...r })),
    ...inGallery.map((r) => ({ type: "Project gallery", ...r })),
    ...asPostCover.map((r) => ({ type: "Article cover", ...r })),
    ...asServiceCover.map((r) => ({ type: "Service", ...r })),
    ...asTeamPhoto.map((r) => ({ type: "Team photo", ...r })),
    ...asClientLogo.map((r) => ({ type: "Client logo", ...r })),
    ...asPortrait.map((r) => ({ type: "Testimonial portrait", ...r })),
    ...asOg.map((r) => ({ type: "Social image", ...r })),
  ];
}

/** Soft delete. The file stays on disk until the asset is purged. */
export async function trashMedia(id: string): Promise<void> {
  await db.update(mediaAssets).set({ deletedAt: new Date() }).where(eq(mediaAssets.id, id));
}

export async function restoreMedia(id: string): Promise<void> {
  await db.update(mediaAssets).set({ deletedAt: null }).where(eq(mediaAssets.id, id));
}

/** Permanent removal: deletes the stored file, then the row. */
export async function purgeMedia(id: string): Promise<void> {
  const asset = await getMediaAsset(id);
  if (!asset) return;
  await storage.remove(asset.storageKey);
  await db.delete(mediaAssets).where(eq(mediaAssets.id, id));
}

/** Replaces the bytes behind an existing asset, keeping every reference intact. */
export async function replaceMedia(id: string, file: File, userId: string) {
  const existing = await getMediaAsset(id);
  if (!existing) throw new UploadRejected("The asset no longer exists.");

  const replacement = await uploadMedia({ file, userId });

  await db
    .update(mediaAssets)
    .set({
      storageKey: replacement.storageKey,
      url: replacement.url,
      kind: replacement.kind,
      mimeType: replacement.mimeType,
      sizeBytes: replacement.sizeBytes,
      checksum: replacement.checksum,
      width: replacement.width,
      height: replacement.height,
      updatedAt: new Date(),
    })
    .where(eq(mediaAssets.id, id));

  // Drop the temporary row created by the upload, and the old file.
  await db.delete(mediaAssets).where(eq(mediaAssets.id, replacement.id));
  await storage.remove(existing.storageKey);
}

export async function mediaCounts() {
  const rows = await db
    .select({ kind: mediaAssets.kind, count: sql<number>`count(*)::int` })
    .from(mediaAssets)
    .where(isNull(mediaAssets.deletedAt))
    .groupBy(mediaAssets.kind);

  const [missingAlt] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(mediaAssets)
    .where(
      and(
        isNull(mediaAssets.deletedAt),
        eq(mediaAssets.kind, "image"),
        or(isNull(mediaAssets.altEn), sql`${mediaAssets.altEn} = ''`)!,
      ),
    );

  return {
    byKind: Object.fromEntries(rows.map((r) => [r.kind, r.count])) as Partial<Record<MediaKind, number>>,
    missingAlt: Number(missingAlt?.count ?? 0),
  };
}

/** Compact list for the editor's media pickers. */
export async function listMediaForPicker(limit = 60) {
  return db
    .select({
      id: mediaAssets.id,
      url: mediaAssets.url,
      kind: mediaAssets.kind,
      altEn: mediaAssets.altEn,
      width: mediaAssets.width,
      height: mediaAssets.height,
    })
    .from(mediaAssets)
    .where(isNull(mediaAssets.deletedAt))
    .orderBy(desc(mediaAssets.createdAt))
    .limit(limit);
}

export { asc };
