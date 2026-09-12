import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db";
import { clients, serviceTranslations, services, teamMemberTranslations, teamMembers } from "@/db/schema";
import { listClients, listHomeProjects, listServices, listTeam } from "@/services/site.service";

import { migrateTestDatabase, truncateAll } from "../helpers/db";
import { makeProject } from "../helpers/factories";

/**
 * The marketing surfaces used to render a hard-coded array, so nothing an
 * editor published ever reached them. These assert the two properties that
 * regression would break: only published/active rows appear, and the newest
 * work comes first.
 */
beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

async function makeService(slug: string, name: string, active = true, sort = 0) {
  const [row] = await db.insert(services).values({ slug, active, sort }).returning();
  await db.insert(serviceTranslations).values([
    { serviceId: row.id, locale: "en", name, summary: "", body: "" },
    { serviceId: row.id, locale: "ar", name: `${name} AR`, summary: "", body: "" },
  ]);
  return row;
}

describe("listHomeProjects", () => {
  it("returns only published, non-deleted work", async () => {
    await makeProject({ slug: "live", status: "published" });
    await makeProject({ slug: "draft", status: "draft" });
    await makeProject({ slug: "gone", status: "published", deletedAt: new Date() });

    const rows = await listHomeProjects("en");
    expect(rows.map((r) => r.slug)).toEqual(["live"]);
  });

  it("puts featured work first, then the newest", async () => {
    await makeProject({
      slug: "older",
      status: "published",
      publishedAt: new Date("2026-01-01"),
    });
    await makeProject({
      slug: "newer",
      status: "published",
      publishedAt: new Date("2026-06-01"),
    });
    await makeProject({
      slug: "starred",
      status: "published",
      featured: true,
      publishedAt: new Date("2025-01-01"),
    });

    const rows = await listHomeProjects("en");
    expect(rows[0].slug).toBe("starred");
    expect(rows.slice(1).map((r) => r.slug)).toEqual(["newer", "older"]);
  });

  it("honours the limit", async () => {
    for (let i = 0; i < 6; i++) await makeProject({ slug: `p${i}`, status: "published" });
    expect(await listHomeProjects("en", 4)).toHaveLength(4);
  });
});

describe("listServices", () => {
  it("hides inactive services and keeps the editor's order", async () => {
    await makeService("third", "Third", true, 2);
    await makeService("first", "First", true, 0);
    await makeService("hidden", "Hidden", false, 1);

    const rows = await listServices("en");
    expect(rows.map((r) => r.slug)).toEqual(["first", "third"]);
  });

  it("returns the requested locale, falling back rather than rendering empty", async () => {
    await makeService("strategy", "Strategy");
    const [ar] = await listServices("ar");
    expect(ar.name).toBe("Strategy AR");
  });
});

describe("listTeam and listClients", () => {
  it("excludes inactive rows", async () => {
    const [visible] = await db
      .insert(teamMembers)
      .values({ slug: "sara", active: true, sort: 0 })
      .returning();
    await db.insert(teamMemberTranslations).values([
      { teamMemberId: visible.id, locale: "en", name: "Sara", role: "Director", bio: "" },
      { teamMemberId: visible.id, locale: "ar", name: "سارة", role: "مديرة", bio: "" },
    ]);
    await db.insert(teamMembers).values({ slug: "hidden", active: false, sort: 1 });

    const team = await listTeam("en");
    expect(team.map((m) => m.slug)).toEqual(["sara"]);
    expect(team[0].name).toBe("Sara");

    await db.insert(clients).values([
      { slug: "acme", name: "Acme", active: true, sort: 0 },
      { slug: "old", name: "Old", active: false, sort: 1 },
    ]);
    expect((await listClients("en")).map((c) => c.slug)).toEqual(["acme"]);
  });
});
