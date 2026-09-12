import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  listExploreProjects,
  listTrendingHashtags,
  listTrendingTags,
  searchSuggestions,
} from "@/services/explore.service";
import { decodeCursor, encodeCursor } from "@/lib/cursor";

import { migrateTestDatabase, truncateAll } from "../helpers/db";
import { makeClient, makeHashtag, makeMedia, makeProject, makeTag } from "../helpers/factories";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

describe("visibility", () => {
  it("returns only published, non-deleted projects", async () => {
    await makeProject({ slug: "live", status: "published" });
    await makeProject({ slug: "draft", status: "draft" });
    await makeProject({ slug: "review", status: "in_review" });
    await makeProject({ slug: "scheduled", status: "scheduled" });
    await makeProject({ slug: "archived", status: "archived" });
    await makeProject({ slug: "trashed", status: "trashed" });
    await makeProject({ slug: "soft-deleted", status: "published", deletedAt: new Date() });

    const page = await listExploreProjects({ locale: "en" });
    expect(page.items.map((p) => p.slug)).toEqual(["live"]);
  });

  it("hides a published row whose publish date is still in the future", async () => {
    await makeProject({ slug: "future", publishedAt: new Date(Date.now() + 86_400_000) });
    await makeProject({ slug: "past", publishedAt: new Date(Date.now() - 86_400_000) });

    const page = await listExploreProjects({ locale: "en" });
    expect(page.items.map((p) => p.slug)).toEqual(["past"]);
  });
});

describe("localisation", () => {
  it("returns the requested locale's title", async () => {
    await makeProject({ slug: "bilingual", titleEn: "Sahra", titleAr: "صحراء" });

    const en = await listExploreProjects({ locale: "en" });
    const ar = await listExploreProjects({ locale: "ar" });

    expect(en.items[0]?.title).toBe("Sahra");
    expect(ar.items[0]?.title).toBe("صحراء");
  });

  it("falls back to the slug rather than rendering an empty heading", async () => {
    // A project row with no translation for the requested locale.
    const project = await makeProject({ slug: "no-translation" });
    const { db } = await import("@/db");
    const { projectTranslations } = await import("@/db");
    const { eq } = await import("drizzle-orm");
    await db.delete(projectTranslations).where(eq(projectTranslations.projectId, project.id));

    const page = await listExploreProjects({ locale: "en" });
    expect(page.items[0]?.title).toBe("no-translation");
  });
});

describe("cursor pagination", () => {
  it("walks every project exactly once with no duplicates or gaps", async () => {
    for (let i = 0; i < 25; i++) {
      await makeProject({
        slug: `p-${String(i).padStart(2, "0")}`,
        publishedAt: new Date(Date.now() - i * 60_000),
      });
    }

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let guard = 0; guard < 10; guard++) {
      const page = await listExploreProjects({ locale: "en", sort: "newest", limit: 7, cursor });
      seen.push(...page.items.map((p) => p.slug));
      if (!page.hasMore || !page.nextCursor) break;
      cursor = page.nextCursor;
    }

    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
  });

  it("reports hasMore correctly on the final page", async () => {
    for (let i = 0; i < 5; i++) await makeProject({ slug: `x-${i}` });

    const page = await listExploreProjects({ locale: "en", limit: 5 });
    expect(page.items).toHaveLength(5);
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeNull();
  });

  it("ignores a malformed cursor instead of failing", async () => {
    await makeProject({ slug: "only" });
    const page = await listExploreProjects({ locale: "en", cursor: "not-a-real-cursor" });
    expect(page.items.map((p) => p.slug)).toEqual(["only"]);
  });
});

describe("sorting", () => {
  it("orders newest and oldest as opposites", async () => {
    await makeProject({ slug: "old", publishedAt: new Date("2024-01-01") });
    await makeProject({ slug: "mid", publishedAt: new Date("2025-01-01") });
    await makeProject({ slug: "new", publishedAt: new Date("2026-01-01") });

    const newest = await listExploreProjects({ locale: "en", sort: "newest" });
    const oldest = await listExploreProjects({ locale: "en", sort: "oldest" });

    expect(newest.items.map((p) => p.slug)).toEqual(["new", "mid", "old"]);
    expect(oldest.items.map((p) => p.slug)).toEqual(["old", "mid", "new"]);
  });

  it("orders by view count for `views`", async () => {
    await makeProject({ slug: "low", viewCount: 3 });
    await makeProject({ slug: "high", viewCount: 99 });

    const page = await listExploreProjects({ locale: "en", sort: "views" });
    expect(page.items.map((p) => p.slug)).toEqual(["high", "low"]);
  });

  it("puts featured work first for `featured`", async () => {
    await makeProject({ slug: "plain", featured: false, explorePriority: 5 });
    await makeProject({ slug: "starred", featured: true, explorePriority: 0 });

    const page = await listExploreProjects({ locale: "en", sort: "featured" });
    expect(page.items[0]?.slug).toBe("starred");
  });
});

describe("search", () => {
  it("matches the localised title", async () => {
    await makeProject({ slug: "a", titleEn: "Identity system", titleAr: "نظام الهوية" });
    await makeProject({ slug: "b", titleEn: "Finance platform", titleAr: "منصة مالية" });

    const en = await listExploreProjects({ locale: "en", q: "identity" });
    expect(en.items.map((p) => p.slug)).toEqual(["a"]);

    const ar = await listExploreProjects({ locale: "ar", q: "الهوية" });
    expect(ar.items.map((p) => p.slug)).toEqual(["a"]);
  });

  it("matches the client name", async () => {
    const client = await makeClient("Sahra House");
    await makeProject({ slug: "with-client", clientId: client.id });
    await makeProject({ slug: "without-client" });

    const page = await listExploreProjects({ locale: "en", q: "sahra" });
    expect(page.items.map((p) => p.slug)).toEqual(["with-client"]);
  });

  it("matches a tag name", async () => {
    const tag = await makeTag("branding", "Branding", "علامات");
    await makeProject({ slug: "tagged", tagIds: [tag.id] });
    await makeProject({ slug: "untagged" });

    const page = await listExploreProjects({ locale: "en", q: "branding" });
    expect(page.items.map((p) => p.slug)).toEqual(["tagged"]);
  });

  it("matches a hashtag", async () => {
    const hashtag = await makeHashtag("motiondesign", "MotionDesign");
    await makeProject({ slug: "hashtagged", hashtagIds: [hashtag.id] });
    await makeProject({ slug: "plain" });

    const page = await listExploreProjects({ locale: "en", q: "motiondesign" });
    expect(page.items.map((p) => p.slug)).toEqual(["hashtagged"]);
  });

  it("treats % and _ as literals, not wildcards", async () => {
    await makeProject({ slug: "literal", titleEn: "100% cotton" });
    await makeProject({ slug: "other", titleEn: "Something else" });

    const page = await listExploreProjects({ locale: "en", q: "%" });
    expect(page.items.map((p) => p.slug)).toEqual(["literal"]);
  });

  it("returns an empty page when nothing matches", async () => {
    await makeProject({ slug: "a", titleEn: "Identity" });
    const page = await listExploreProjects({ locale: "en", q: "zzzzzz" });
    expect(page.items).toEqual([]);
    expect(page.hasMore).toBe(false);
  });
});

describe("filters", () => {
  it("filters by tag slug", async () => {
    const tag = await makeTag("editorial");
    await makeProject({ slug: "in-tag", tagIds: [tag.id] });
    await makeProject({ slug: "not-in-tag" });

    const page = await listExploreProjects({ locale: "en", tag: "editorial" });
    expect(page.items.map((p) => p.slug)).toEqual(["in-tag"]);
  });

  it("filters by hashtag slug", async () => {
    const hashtag = await makeHashtag("brandidentity", "BrandIdentity");
    await makeProject({ slug: "in-hashtag", hashtagIds: [hashtag.id] });
    await makeProject({ slug: "not-in-hashtag" });

    const page = await listExploreProjects({ locale: "en", hashtag: "brandidentity" });
    expect(page.items.map((p) => p.slug)).toEqual(["in-hashtag"]);
  });
});

describe("tiles", () => {
  it("reports media count and video presence for the grid indicators", async () => {
    const image = await makeMedia();
    const video = await makeMedia({ kind: "video", mimeType: "video/mp4" });
    await makeProject({ slug: "mixed", coverMediaId: image.id, mediaIds: [image.id, video.id] });

    const page = await listExploreProjects({ locale: "en" });
    expect(page.items[0]?.mediaCount).toBe(2);
    expect(page.items[0]?.hasVideo).toBe(true);
    expect(page.items[0]?.cover?.url).toBe(image.url);
  });

  it("uses the locale's alt text and falls back to empty, never invented text", async () => {
    const media = await makeMedia({ altEn: "English alt", altAr: null });
    await makeProject({ slug: "alt", coverMediaId: media.id });

    const en = await listExploreProjects({ locale: "en" });
    const ar = await listExploreProjects({ locale: "ar" });
    expect(en.items[0]?.cover?.alt).toBe("English alt");
    expect(ar.items[0]?.cover?.alt).toBe("");
  });
});

describe("trending", () => {
  it("ranks tags by real published usage and excludes unused ones", async () => {
    const used = await makeTag("used");
    const unused = await makeTag("unused");
    await makeProject({ slug: "one", tagIds: [used.id] });
    await makeProject({ slug: "two", tagIds: [used.id] });
    await makeProject({ slug: "draft-only", status: "draft", tagIds: [unused.id] });

    const trending = await listTrendingTags("en");
    expect(trending.map((t) => t.slug)).toEqual(["used"]);
    expect(trending[0]?.count).toBe(2);
  });

  it("ranks hashtags by real published usage", async () => {
    const hashtag = await makeHashtag("motion", "Motion");
    await makeProject({ slug: "a", hashtagIds: [hashtag.id] });

    const trending = await listTrendingHashtags();
    expect(trending.map((h) => h.slug)).toEqual(["motion"]);
  });
});

describe("suggestions", () => {
  it("requires at least two characters", async () => {
    await makeProject({ slug: "a", titleEn: "Identity" });
    const result = await searchSuggestions("i", "en");
    expect(result.projects).toEqual([]);
  });

  it("suggests projects, tags and hashtags", async () => {
    const tag = await makeTag("identity", "Identity", "الهوية");
    await makeHashtag("identitywork", "IdentityWork");
    await makeProject({ slug: "id-project", titleEn: "Identity system", tagIds: [tag.id] });

    const result = await searchSuggestions("identity", "en");
    expect(result.projects.map((p) => p.slug)).toContain("id-project");
    expect(result.tags.map((t) => t.slug)).toContain("identity");
    expect(result.hashtags.map((h) => h.slug)).toContain("identitywork");
  });
});

describe("cursor codec", () => {
  it("round-trips", () => {
    const encoded = encodeCursor({ value: "2026-01-01T00:00:00.000Z", id: "abc" });
    expect(decodeCursor(encoded)).toEqual({ value: "2026-01-01T00:00:00.000Z", id: "abc" });
  });

  it("rejects junk rather than throwing", () => {
    expect(decodeCursor("not-base64!!")).toBeNull();
    expect(decodeCursor("")).toBeNull();
    expect(decodeCursor(null)).toBeNull();
    expect(decodeCursor(Buffer.from('{"nope":1}').toString("base64url"))).toBeNull();
  });
});
