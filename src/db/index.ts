import "server-only";

import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

import { env } from "@/lib/env";
import * as coreSchema from "./schema";
import * as socialSchema from "./schema-social";

/** Combined schema so relational queries can traverse editorial and social tables. */
const schema = { ...coreSchema, ...socialSchema };

/**
 * One database client for two drivers.
 *
 * - `DATABASE_URL` set   -> node-postgres against a real Postgres server.
 * - `DATABASE_URL` unset -> PGlite, an embedded build of Postgres, persisted
 *   under `PGLITE_DIR`. Identical SQL and identical migrations, so local work
 *   and CI exercise the same statements that run in production.
 *
 * Both drivers expose the same Drizzle query surface, so the PGlite handle is
 * presented under the node-postgres type rather than forcing every repository
 * to branch on a union.
 */
export type Database = NodePgDatabase<typeof schema>;

declare global {
  // Reused across hot reloads so dev does not exhaust connections or fight
  // PGlite over its single-writer data directory.
  var __nawaDb: Database | undefined;
  var __nawaPool: Pool | undefined;
  var __nawaPglite: PGlite | undefined;
}

function create(): Database {
  if (env.DATABASE_URL) {
    const pool =
      globalThis.__nawaPool ??
      new Pool({
        connectionString: env.DATABASE_URL,
        max: 10,
        idleTimeoutMillis: 30_000,
      });
    if (env.NODE_ENV !== "production") globalThis.__nawaPool = pool;
    return drizzlePg(pool, { schema });
  }

  // `memory://` gives each test worker its own isolated in-process database,
  // so parallel suites never contend over one data directory.
  const client =
    globalThis.__nawaPglite ??
    (env.PGLITE_DIR === "memory://" ? new PGlite() : new PGlite(env.PGLITE_DIR));
  if (env.NODE_ENV !== "production") globalThis.__nawaPglite = client;
  return drizzlePglite(client, { schema }) as unknown as Database;
}

export const db: Database = globalThis.__nawaDb ?? create();
if (env.NODE_ENV !== "production") globalThis.__nawaDb = db;

/**
 * Releases the underlying connection or data directory.
 *
 * CLI scripts MUST call this before exiting. PGlite writes a `postmaster.pid`
 * lock into its data directory and removes it only on a clean shutdown; exiting
 * without closing leaves the directory locked, and killing a process mid-write
 * can leave it unrecoverable. Long-running servers never call this.
 */
export async function closeDatabase(): Promise<void> {
  if (globalThis.__nawaPglite) {
    await globalThis.__nawaPglite.close();
    globalThis.__nawaPglite = undefined;
  }
  if (globalThis.__nawaPool) {
    await globalThis.__nawaPool.end();
    globalThis.__nawaPool = undefined;
  }
  globalThis.__nawaDb = undefined;
}

export { schema };
export * from "./schema";
export * from "./schema-social";
