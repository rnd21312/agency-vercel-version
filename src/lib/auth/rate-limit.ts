import "server-only";

import { lt, sql } from "drizzle-orm";

import { db } from "@/db";
import { rateLimits } from "@/db/schema";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  /** Seconds until the window resets. Suitable for a `Retry-After` header. */
  retryAfter: number;
};

/**
 * Fixed-window rate limiter backed by the database.
 *
 * A single `INSERT ... ON CONFLICT DO UPDATE` performs the read, the expiry
 * check and the increment atomically, so two concurrent requests cannot both
 * observe the same pre-increment count and slip past the limit.
 *
 * The window end is computed in JavaScript and bound as a timestamp rather than
 * built with `make_interval(secs => $n)`: the PGlite driver cannot infer a type
 * for a bare numeric parameter in that position and rejects the statement.
 * Binding a Date works identically on both drivers. Expiry *comparisons* still
 * use the database clock, which is what matters for correctness across nodes.
 *
 * ponytail: fixed window, not a sliding log. It admits a burst at a window
 * boundary (up to 2x the limit across two adjacent windows), which is an
 * accepted trade for login and form abuse. Move to a sliding window in Redis if
 * this ever fronts something needing precise pacing.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const windowEnd = new Date(Date.now() + windowSeconds * 1000);

  const result = await db.execute<{ count: number; expires_at: string | Date }>(sql`
    insert into ${rateLimits} (key, count, expires_at)
    values (${key}, 1, ${windowEnd})
    on conflict (key) do update set
      count = case
        when ${rateLimits.expiresAt} <= now() then 1
        else ${rateLimits.count} + 1
      end,
      expires_at = case
        when ${rateLimits.expiresAt} <= now() then ${windowEnd}
        else ${rateLimits.expiresAt}
      end
    returning count, expires_at
  `);

  const row = unwrapRow<{ count: number; expires_at: string | Date }>(result);
  const count = Number(row?.count ?? 1);
  const expiresAt = row?.expires_at ? new Date(row.expires_at) : windowEnd;
  const retryAfter = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));

  return {
    allowed: count <= limit,
    remaining: Math.max(0, limit - count),
    retryAfter,
  };
}

/**
 * node-postgres returns `{ rows }`; the PGlite driver returns the array
 * directly. Normalise so callers do not care which driver is configured.
 */
function unwrapRow<T>(result: unknown): T | undefined {
  if (Array.isArray(result)) return result[0] as T | undefined;
  return (result as { rows?: T[] })?.rows?.[0];
}

/** Clears a counter early, e.g. after a successful login. */
export async function resetRateLimit(key: string): Promise<void> {
  await db.delete(rateLimits).where(sql`${rateLimits.key} = ${key}`);
}

/** Housekeeping for expired rows; safe to call from a scheduled job. */
export async function pruneRateLimits(): Promise<number> {
  const result = await db.delete(rateLimits).where(lt(rateLimits.expiresAt, new Date()));
  return (result as unknown as { rowCount?: number }).rowCount ?? 0;
}

/** Named policies so limits are declared once and reused across call sites. */
export const RATE_LIMITS = {
  login: { limit: 8, windowSeconds: 15 * 60 },
  passwordReset: { limit: 5, windowSeconds: 60 * 60 },
  contactForm: { limit: 5, windowSeconds: 60 * 60 },
  mediaUpload: { limit: 60, windowSeconds: 60 * 60 },
} as const;
