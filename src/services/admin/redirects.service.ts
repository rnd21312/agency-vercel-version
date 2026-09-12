import "server-only";

import { and, asc, eq, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { redirects } from "@/db/schema";
import { locales } from "@/lib/i18n";

/**
 * Redirect management.
 *
 * Two rules keep the table safe to apply blindly at request time:
 * a source may never equal its own destination, and following the chain from a
 * new source must terminate. Without the second check, `/a -> /b` plus
 * `/b -> /a` is an infinite loop that takes the site down.
 */

export type RedirectRow = typeof redirects.$inferSelect;

export async function listRedirects(q?: string) {
  const like = q?.trim() ? `%${q.trim().replace(/[%_]/g, (m) => `\\${m}`)}%` : null;
  return db
    .select()
    .from(redirects)
    .where(like ? sql`${redirects.source} ilike ${like} or ${redirects.destination} ilike ${like}` : undefined)
    .orderBy(asc(redirects.source));
}

/**
 * Walks the redirect chain that would result from adding `source -> destination`.
 * Returns the offending path when a cycle or an over-long chain is found.
 */
export async function detectRedirectLoop(
  source: string,
  destination: string,
  ignoreId?: string,
): Promise<string | null> {
  if (source === destination) return source;

  const rows = await db
    .select({ id: redirects.id, source: redirects.source, destination: redirects.destination })
    .from(redirects)
    .where(ignoreId ? ne(redirects.id, ignoreId) : undefined);

  const map = new Map(rows.filter((r) => r.source !== source).map((r) => [r.source, r.destination]));
  map.set(source, destination);

  const seen = new Set<string>([source]);
  let current = destination;
  // A chain longer than this is a configuration mistake even without a cycle.
  for (let hops = 0; hops < 10; hops++) {
    if (seen.has(current)) return current;
    seen.add(current);
    const next = map.get(current);
    if (!next) return null;
    current = next;
  }
  return current;
}

export async function upsertRedirect(input: {
  id?: string;
  source: string;
  destination: string;
  statusCode: number;
  active: boolean;
  note?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const source = normalisePath(input.source);
  const destination = input.destination.startsWith("http")
    ? input.destination
    : normalisePath(input.destination);

  if (!source.startsWith("/")) return { ok: false, error: "Source must start with /" };

  const loop = await detectRedirectLoop(source, destination, input.id);
  if (loop) {
    return { ok: false, error: `That would create a redirect loop at ${loop}.` };
  }

  if (input.id) {
    await db
      .update(redirects)
      .set({
        source,
        destination,
        statusCode: input.statusCode,
        active: input.active,
        note: input.note ?? null,
        updatedAt: new Date(),
      })
      .where(eq(redirects.id, input.id));
  } else {
    await db
      .insert(redirects)
      .values({
        source,
        destination,
        statusCode: input.statusCode,
        active: input.active,
        note: input.note ?? null,
      })
      .onConflictDoUpdate({
        target: redirects.source,
        set: { destination, statusCode: input.statusCode, active: input.active, updatedAt: new Date() },
      });
  }
  return { ok: true };
}

export async function deleteRedirect(id: string): Promise<void> {
  await db.delete(redirects).where(eq(redirects.id, id));
}

/** Trailing slashes are stripped so `/a` and `/a/` cannot both be stored. */
function normalisePath(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length <= 1) return trimmed;
  return trimmed.replace(/\/+$/, "");
}

/**
 * Records redirects for a slug change, one per locale, so shared links keep
 * working after an editor renames a published item.
 */
export async function createRedirectForSlugChange(
  segment: "blog" | "work",
  oldSlug: string,
  newSlug: string,
  userId: string,
): Promise<void> {
  for (const locale of locales) {
    const source = `/${locale}/${segment}/${oldSlug}`;
    const destination = `/${locale}/${segment}/${newSlug}`;
    if (await detectRedirectLoop(source, destination)) continue;
    await db
      .insert(redirects)
      .values({
        source,
        destination,
        statusCode: 308,
        active: true,
        note: `Automatic: slug changed by ${userId}`,
      })
      .onConflictDoUpdate({
        target: redirects.source,
        set: { destination, active: true, updatedAt: new Date() },
      });
  }
}

/** Looks up an active redirect for a path. Used by the request-time handler. */
export async function findRedirect(path: string): Promise<RedirectRow | null> {
  const [row] = await db
    .select()
    .from(redirects)
    .where(and(eq(redirects.source, normalisePath(path)), eq(redirects.active, true)))
    .limit(1);
  if (row) {
    // Fire-and-forget hit counter; a failure here must not block the redirect.
    void db
      .update(redirects)
      .set({ hits: sql`${redirects.hits} + 1` })
      .where(eq(redirects.id, row.id))
      .catch(() => {});
  }
  return row ?? null;
}
