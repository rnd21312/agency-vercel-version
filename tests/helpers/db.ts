import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";

import { db } from "@/db";

/**
 * Each vitest worker gets its own in-memory PGlite database (see tests/setup.ts),
 * so migrations only need to run once per worker process. Tests then truncate
 * between cases rather than rebuilding the schema every time.
 */
let migrated: Promise<void> | undefined;

export function migrateTestDatabase(): Promise<void> {
  // The migrator is driver-specific; `db` is presented under the node-postgres
  // type but is a PGlite handle in tests.
  migrated ??= migrate(db as never, { migrationsFolder: "./drizzle" });
  return migrated;
}

/** Empties every application table, preserving the schema and the enum types. */
export async function truncateAll(): Promise<void> {
  await migrateTestDatabase();
  const result = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public' and tablename <> '__drizzle_migrations'`,
  );
  const rows = unwrap<{ tablename: string }>(result);
  if (rows.length === 0) return;
  const list = rows.map((r) => `"${r.tablename}"`).join(", ");
  await db.execute(sql.raw(`truncate table ${list} restart identity cascade`));
}

/**
 * node-postgres returns `{ rows }`; PGlite's Drizzle driver returns the array
 * directly. Normalising here keeps that difference out of the tests.
 */
export function unwrap<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const maybe = result as { rows?: T[] };
  return maybe?.rows ?? [];
}
