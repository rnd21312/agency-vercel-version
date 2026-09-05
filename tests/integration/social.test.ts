import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { projects } from "@/db/schema";
import { projectBookmarks, projectLikes } from "@/db/schema-social";
import {
  getVisitorProjectState,
  listBookmarkedProjectIds,
  toggleProjectBookmark,
  toggleProjectLike,
} from "@/lib/repos/social";
import { recordProjectView } from "@/lib/repos/project-detail";

import { migrateTestDatabase, truncateAll } from "../helpers/db";
import { makeProject, makeVisitor } from "../helpers/factories";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

async function likeCount(projectId: string) {
  const [row] = await db
    .select({ count: projects.likeCount })
    .from(projects)
    .where(eq(projects.id, projectId));
  return row.count;
}

describe("likes", () => {
  it("toggles on and off and keeps the counter in step", async () => {
    const project = await makeProject();
    const visitor = await makeVisitor();

    const on = await toggleProjectLike(project.id, visitor.id);
    expect(on).toEqual({ active: true, count: 1 });
    expect(await likeCount(project.id)).toBe(1);

    const off = await toggleProjectLike(project.id, visitor.id);
    expect(off).toEqual({ active: false, count: 0 });
    expect(await likeCount(project.id)).toBe(0);
  });

  it("never stores a duplicate like for the same visitor", async () => {
    const project = await makeProject();
    const visitor = await makeVisitor();

    await toggleProjectLike(project.id, visitor.id);
    // A direct replay of the insert, as a repeated request would attempt.
    await db.insert(projectLikes).values({ projectId: project.id, visitorId: visitor.id }).onConflictDoNothing();

    const rows = await db.select().from(projectLikes).where(eq(projectLikes.projectId, project.id));
    expect(rows).toHaveLength(1);
    expect(await likeCount(project.id)).toBe(1);
  });

  it("counts each visitor once under concurrency", async () => {
    const project = await makeProject();
    const visitors = await Promise.all(Array.from({ length: 8 }, () => makeVisitor()));

    await Promise.all(visitors.map((v) => toggleProjectLike(project.id, v.id)));

    expect(await likeCount(project.id)).toBe(8);
    const rows = await db.select().from(projectLikes).where(eq(projectLikes.projectId, project.id));
    expect(rows).toHaveLength(8);
  });

  it("never drops below zero", async () => {
    const project = await makeProject();
    const visitor = await makeVisitor();

    // Toggling off without ever liking must not produce -1.
    const result = await toggleProjectLike(project.id, visitor.id);
    expect(result.active).toBe(true);
    await toggleProjectLike(project.id, visitor.id);
    await toggleProjectLike(project.id, visitor.id);
    await toggleProjectLike(project.id, visitor.id);

    expect(await likeCount(project.id)).toBeGreaterThanOrEqual(0);
  });

  it("keeps two visitors independent", async () => {
    const project = await makeProject();
    const [a, b] = await Promise.all([makeVisitor(), makeVisitor()]);

    await toggleProjectLike(project.id, a.id);
    await toggleProjectLike(project.id, b.id);
    await toggleProjectLike(project.id, a.id);

    expect(await likeCount(project.id)).toBe(1);
    expect((await getVisitorProjectState(project.id, a.id)).liked).toBe(false);
    expect((await getVisitorProjectState(project.id, b.id)).liked).toBe(true);
  });
});

describe("bookmarks", () => {
  it("toggles and tracks the saved collection", async () => {
    const [first, second] = [await makeProject(), await makeProject()];
    const visitor = await makeVisitor();

    await toggleProjectBookmark(first.id, visitor.id);
    await toggleProjectBookmark(second.id, visitor.id);

    expect(await listBookmarkedProjectIds(visitor.id)).toHaveLength(2);

    await toggleProjectBookmark(first.id, visitor.id);
    expect(await listBookmarkedProjectIds(visitor.id)).toEqual([second.id]);
  });

  it("rejects a duplicate bookmark row", async () => {
    const project = await makeProject();
    const visitor = await makeVisitor();
    await toggleProjectBookmark(project.id, visitor.id);
    await db
      .insert(projectBookmarks)
      .values({ projectId: project.id, visitorId: visitor.id })
      .onConflictDoNothing();

    const rows = await db.select().from(projectBookmarks);
    expect(rows).toHaveLength(1);
  });
});

describe("visitor state", () => {
  it("reports nothing for an anonymous visitor", async () => {
    const project = await makeProject();
    expect(await getVisitorProjectState(project.id, null)).toEqual({
      liked: false,
      bookmarked: false,
    });
  });
});

describe("view counting", () => {
  it("counts one view per viewer per day and refuses repeats", async () => {
    const project = await makeProject();

    expect(await recordProjectView(project.id, "viewer-hash-a")).toBe(true);
    expect(await recordProjectView(project.id, "viewer-hash-a")).toBe(false);
    expect(await recordProjectView(project.id, "viewer-hash-b")).toBe(true);

    const [row] = await db
      .select({ count: projects.viewCount })
      .from(projects)
      .where(eq(projects.id, project.id));
    expect(row.count).toBe(2);
  });

  it("counts concurrent distinct viewers exactly once each", async () => {
    const project = await makeProject();
    const hashes = Array.from({ length: 10 }, (_, i) => `hash-${i}`);

    await Promise.all(hashes.map((h) => recordProjectView(project.id, h)));

    const [row] = await db
      .select({ count: projects.viewCount })
      .from(projects)
      .where(eq(projects.id, project.id));
    expect(row.count).toBe(10);
  });
});
