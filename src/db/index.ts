import "server-only";

import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

import { env } from "@/lib/env";
import * as coreSchema from "./schema";
import * as discoverySchema from "./schema-discovery";

/** Combined schema so relational queries can traverse editorial and social tables. */
const schema = { ...coreSchema, ...discoverySchema };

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
  var __nawaShutdownBound: boolean | undefined;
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

/**
 * Close PGlite when the process is asked to stop.
 *
 * PGlite persists to a data directory and its WASM build does not replay a
 * write-ahead log on the next open, so an unclean exit can leave the directory
 * unreadable. Handling the catchable signals covers Ctrl+C and a normal
 * `preview_stop`. A hard kill (SIGKILL / `taskkill /F`) cannot be trapped, so
 * `npm run db:setup` exists to rebuild the local database in one step.
 */
function registerShutdown() {
  if (globalThis.__nawaShutdownBound) return;
  globalThis.__nawaShutdownBound = true;
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void closeDatabase().finally(() => process.exit(0));
    });
  }
}

/**
 * Lazily constructed so that merely importing this module never opens a
 * connection. `next build` collects page data by importing every route; with an
 * eager client that alone spun up PGlite in each build worker, which then
 * fought over the single-writer data directory. Nothing connects until a query
 * is actually issued.
 */
function resolveDb(): Database {
  const existing = globalThis.__nawaDb ?? create();
  globalThis.__nawaDb = existing;
  registerShutdown();
  return existing;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const real = resolveDb() as unknown as Record<string | symbol, unknown>;
    const value = Reflect.get(real, property);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, property) {
    return Reflect.has(resolveDb() as unknown as object, property);
  },
});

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
export * from "./schema-discovery";
