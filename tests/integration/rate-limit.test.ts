import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { consumeRateLimit, pruneRateLimits, resetRateLimit } from "@/lib/auth/rate-limit";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";
import { sql } from "drizzle-orm";

import { migrateTestDatabase, truncateAll } from "../helpers/db";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

describe("consumeRateLimit", () => {
  it("allows exactly `limit` attempts then denies", async () => {
    const key = "login:1.2.3.4";
    for (let attempt = 1; attempt <= 3; attempt++) {
      const result = await consumeRateLimit(key, 3, 60);
      expect(result.allowed, `attempt ${attempt} should be allowed`).toBe(true);
      expect(result.remaining).toBe(3 - attempt);
    }

    const blocked = await consumeRateLimit(key, 3, 60);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(blocked.retryAfter).toBeLessThanOrEqual(60);
  });

  it("keeps counters for different keys independent", async () => {
    await consumeRateLimit("a", 1, 60);
    const a = await consumeRateLimit("a", 1, 60);
    const b = await consumeRateLimit("b", 1, 60);

    expect(a.allowed).toBe(false);
    expect(b.allowed).toBe(true);
  });

  it("starts a fresh window once the previous one has expired", async () => {
    const key = "expiring";
    await consumeRateLimit(key, 1, 60);
    expect((await consumeRateLimit(key, 1, 60)).allowed).toBe(false);

    // Age the window rather than sleeping, so the test stays fast and exercises
    // the same expiry branch the limiter uses in production.
    await db.execute(
      sql`update ${rateLimits} set expires_at = now() - interval '1 second' where key = ${key}`,
    );

    const afterReset = await consumeRateLimit(key, 1, 60);
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(0);
  });

  it("counts concurrent attempts atomically", async () => {
    const key = "concurrent";
    const results = await Promise.all(
      Array.from({ length: 10 }, () => consumeRateLimit(key, 4, 60)),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(4);
  });

  it("resetRateLimit clears the counter", async () => {
    await consumeRateLimit("reset-me", 1, 60);
    expect((await consumeRateLimit("reset-me", 1, 60)).allowed).toBe(false);

    await resetRateLimit("reset-me");
    expect((await consumeRateLimit("reset-me", 1, 60)).allowed).toBe(true);
  });

  it("pruneRateLimits removes only expired rows", async () => {
    await consumeRateLimit("fresh", 5, 600);
    await consumeRateLimit("stale", 5, 600);
    await db.execute(
      sql`update ${rateLimits} set expires_at = now() - interval '1 hour' where key = 'stale'`,
    );

    const removed = await pruneRateLimits();
    expect(removed).toBe(1);

    const remaining = await db.select().from(rateLimits);
    expect(remaining.map((r) => r.key)).toEqual(["fresh"]);
  });
});
