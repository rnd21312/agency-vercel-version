import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { seoRecords, users } from "@/db/schema";
import { seoIssues, viewSummary } from "@/services/admin/insights.service";
import { listStaff, listUsers, otherOwnerCount, setUserStatus } from "@/services/admin/users.service";
import { projectViews } from "@/db/schema-discovery";

import { migrateTestDatabase, truncateAll } from "../helpers/db";
import { makeProject } from "../helpers/factories";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

async function makeUser(overrides: Partial<typeof users.$inferInsert> = {}) {
  const [row] = await db
    .insert(users)
    .values({
      email: `${crypto.randomUUID()}@nawa.test`,
      name: "Person",
      role: "editor",
      status: "active",
      ...overrides,
    })
    .returning();
  return row;
}

describe("seoIssues", () => {
  it("reports a published item with no description", async () => {
    await makeProject({ slug: "no-meta", status: "published", summaryEn: "" });
    const issues = await seoIssues();
    expect(issues.some((i) => i.slug === "no-meta")).toBe(true);
  });

  it("ignores drafts, which are not live yet", async () => {
    await makeProject({ slug: "draft-item", status: "draft", summaryEn: "" });
    const issues = await seoIssues();
    expect(issues.some((i) => i.slug === "draft-item")).toBe(false);
  });

  it("flags an explicit no-index on published content", async () => {
    const project = await makeProject({ slug: "hidden", status: "published" });
    await db.insert(seoRecords).values({
      entityType: "project",
      entityId: project.id,
      locale: "en",
      title: "Fine title",
      description: "A perfectly adequate description of the project.",
      noIndex: true,
    });
    const issues = await seoIssues();
    const issue = issues.find((i) => i.slug === "hidden");
    expect(issue?.problems.some((p) => p.includes("no-index"))).toBe(true);
  });

  it("flags an over-long description", async () => {
    const project = await makeProject({ slug: "verbose", status: "published" });
    await db.insert(seoRecords).values({
      entityType: "project",
      entityId: project.id,
      locale: "en",
      title: "Fine",
      description: "x".repeat(200),
      noIndex: false,
    });
    const issues = await seoIssues();
    expect(issues.find((i) => i.slug === "verbose")?.problems.join(" ")).toContain("158");
  });
});

describe("viewSummary", () => {
  it("counts distinct viewer/day rows, not requests", async () => {
    const project = await makeProject({ slug: "watched", status: "published" });
    const day = new Date().toISOString().slice(0, 10);
    await db.insert(projectViews).values([
      { projectId: project.id, day, viewerHash: "reader-a" },
      { projectId: project.id, day, viewerHash: "reader-b" },
    ]);

    const summary = await viewSummary(30);
    expect(summary.projectViews).toBe(2);
    expect(summary.topProjects[0].slug).toBe("watched");
    expect(summary.topProjects[0].views).toBe(2);
  });

  it("excludes views older than the window", async () => {
    const project = await makeProject({ slug: "stale", status: "published" });
    await db.insert(projectViews).values({
      projectId: project.id,
      day: "2020-01-01",
      viewerHash: "old-reader",
    });
    expect((await viewSummary(30)).projectViews).toBe(0);
  });
});

describe("staff accounts", () => {
  it("excludes suspended accounts from the assignable list", async () => {
    const active = await makeUser({ name: "Active" });
    const suspended = await makeUser({ name: "Suspended", status: "suspended" });

    const staff = await listStaff();
    expect(staff.map((s) => s.id)).toContain(active.id);
    expect(staff.map((s) => s.id)).not.toContain(suspended.id);
  });

  it("counts other active owners so the last one cannot be demoted", async () => {
    const owner = await makeUser({ role: "owner" });
    expect(await otherOwnerCount(owner.id)).toBe(0);

    const second = await makeUser({ role: "owner" });
    expect(await otherOwnerCount(owner.id)).toBe(1);

    // A suspended owner is not a way back in, so it must not count.
    await setUserStatus(second.id, "suspended");
    expect(await otherOwnerCount(owner.id)).toBe(0);
  });

  it("reports zero active sessions for a fresh account", async () => {
    const user = await makeUser();
    const rows = await listUsers();
    expect(rows.find((r) => r.id === user.id)?.activeSessions).toBe(0);
  });

  it("persists a status change", async () => {
    const user = await makeUser();
    await setUserStatus(user.id, "suspended");
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.status).toBe("suspended");
  });
});
