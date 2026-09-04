import "server-only";

import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

import { env } from "@/lib/env";
import * as schema from "./schema";

/**
 * One database client for two drivers.
 *
 * - `DATABASE_URL` set  -> node-postgres against a real Postgres server.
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
  // eslint-disable-next-line no-var
  var __nawaDb: Database | undefined;
  // eslint-disable-next-line no-var
  var __nawaPool: Pool | undefined;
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
    env.PGLITE_DIR === "memory://" ? new PGlite() : new PGlite(env.PGLITE_DIR);
  return drizzlePglite(client, { schema }) as unknown as Database;
}

export const db: Database = globalThis.__nawaDb ?? create();
if (env.NODE_ENV !== "production") globalThis.__nawaDb = db;

export { schema };
export * from "./schema";
