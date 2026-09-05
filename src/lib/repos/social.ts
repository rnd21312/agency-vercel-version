import "server-only";

import { and, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { projects } from "@/db/schema";
import { projectBookmarks, projectLikes } from "@/db/schema-social";

/**
 * Likes and bookmarks.
 *
 * Two invariants drive the design:
 *
 * 1. A visitor can never like the same project twice. The composite primary key
 *    enforces that in the database, so a double-tap or a replayed request
 *    cannot create a second row no matter how the UI behaves.
 *
 * 2. The denormalised counter must match the number of rows. Every mutation
 *    runs in a transaction and increments with `col = col + 1` in SQL, and the
 *    counter is only adjusted when the insert or delete actually changed
 *    something - so concurrent writers cannot lose or double-count.
 */

export type ToggleResult = {
  active: boolean;
  count: number;
};

export async function toggleProjectLike(
  projectId: string,
  visitorId: string,
): Promise<ToggleResult> {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(projectLikes)
      .values({ projectId, visitorId })
      .onConflictDoNothing()
      .returning({ projectId: projectLikes.projectId });

    if (inserted.length > 0) {
      const [row] = await tx
        .update(projects)
        .set({ likeCount: sql`${projects.likeCount} + 1` })
        .where(eq(projects.id, projectId))
        .returning({ count: projects.likeCount });
      return { active: true, count: row?.count ?? 0 };
    }

    const removed = await tx
      .delete(projectLikes)
      .where(and(eq(projectLikes.projectId, projectId), eq(projectLikes.visitorId, visitorId)))
      .returning({ projectId: projectLikes.projectId });

    if (removed.length === 0) {
      // Nothing changed; report the current value rather than guessing.
      const [row] = await tx
        .select({ count: projects.likeCount })
        .from(projects)
        .where(eq(projects.id, projectId));
      return { active: false, count: row?.count ?? 0 };
    }

    const [row] = await tx
      .update(projects)
      // `greatest(...)` is a floor: a counter must never render as negative
      // even if historical data drifted.
      .set({ likeCount: sql`greatest(${projects.likeCount} - 1, 0)` })
      .where(eq(projects.id, projectId))
      .returning({ count: projects.likeCount });
    return { active: false, count: row?.count ?? 0 };
  });
}

export async function toggleProjectBookmark(
  projectId: string,
  visitorId: string,
): Promise<ToggleResult> {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(projectBookmarks)
      .values({ projectId, visitorId })
      .onConflictDoNothing()
      .returning({ projectId: projectBookmarks.projectId });

    if (inserted.length > 0) {
      const [row] = await tx
        .update(projects)
        .set({ bookmarkCount: sql`${projects.bookmarkCount} + 1` })
        .where(eq(projects.id, projectId))
        .returning({ count: projects.bookmarkCount });
      return { active: true, count: row?.count ?? 0 };
    }

    const removed = await tx
      .delete(projectBookmarks)
      .where(
        and(eq(projectBookmarks.projectId, projectId), eq(projectBookmarks.visitorId, visitorId)),
      )
      .returning({ projectId: projectBookmarks.projectId });

    if (removed.length === 0) {
      const [row] = await tx
        .select({ count: projects.bookmarkCount })
        .from(projects)
        .where(eq(projects.id, projectId));
      return { active: false, count: row?.count ?? 0 };
    }

    const [row] = await tx
      .update(projects)
      .set({ bookmarkCount: sql`greatest(${projects.bookmarkCount} - 1, 0)` })
      .where(eq(projects.id, projectId))
      .returning({ count: projects.bookmarkCount });
    return { active: false, count: row?.count ?? 0 };
  });
}

/** What the current visitor has already done to this project. */
export async function getVisitorProjectState(
  projectId: string,
  visitorId: string | null,
): Promise<{ liked: boolean; bookmarked: boolean }> {
  if (!visitorId) return { liked: false, bookmarked: false };

  const [likeRow, bookmarkRow] = await Promise.all([
    db
      .select({ projectId: projectLikes.projectId })
      .from(projectLikes)
      .where(and(eq(projectLikes.projectId, projectId), eq(projectLikes.visitorId, visitorId)))
      .limit(1),
    db
      .select({ projectId: projectBookmarks.projectId })
      .from(projectBookmarks)
      .where(
        and(eq(projectBookmarks.projectId, projectId), eq(projectBookmarks.visitorId, visitorId)),
      )
      .limit(1),
  ]);

  return { liked: likeRow.length > 0, bookmarked: bookmarkRow.length > 0 };
}

/** The visitor's saved collection. */
export async function listBookmarkedProjectIds(visitorId: string): Promise<string[]> {
  const rows = await db
    .select({ projectId: projectBookmarks.projectId })
    .from(projectBookmarks)
    .where(eq(projectBookmarks.visitorId, visitorId))
    .orderBy(sql`${projectBookmarks.createdAt} desc`);
  return rows.map((r) => r.projectId);
}
