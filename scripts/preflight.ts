import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";

/**
 * Guards the CLI scripts against PGlite's single-writer data directory.
 *
 * PGlite is one embedded Postgres per data directory. If a second process opens
 * the same directory, or if a previous process was killed and left its
 * `postmaster.pid` behind, PGlite aborts inside WASM with an unreadable
 * "RuntimeError: Aborted()". That is a terrible first experience, so translate
 * it into an instruction.
 *
 * PGlite records a synthetic PID (-42), so there is no way to tell a live
 * holder from a stale file. The script therefore refuses rather than guessing,
 * and `npm run db:unlock` is the deliberate escape hatch.
 *
 * None of this applies to a real Postgres server: set DATABASE_URL and the
 * constraint disappears entirely.
 */
export function assertLocalDatabaseAvailable(): void {
  if (process.env.DATABASE_URL) return;

  const dir = process.env.PGLITE_DIR ?? "./.pglite";
  if (dir === "memory://") return;

  const lock = join(dir, "postmaster.pid");
  if (!existsSync(lock)) return;

  console.error(
    [
      "",
      `The embedded database at ${dir} is locked.`,
      "",
      "PGlite allows one process at a time. Either:",
      "  1. the Next.js dev server is running  -> stop it, then rerun this command; or",
      "  2. a previous process was killed      -> run `npm run db:unlock`.",
      "",
      "This limitation is local-only. Set DATABASE_URL to a real Postgres server",
      "and any number of processes can connect at once.",
      "",
    ].join("\n"),
  );
  process.exit(1);
}

/** Removes a stale lock file. Exposed as `npm run db:unlock`. */
export function unlockLocalDatabase(): void {
  const dir = process.env.PGLITE_DIR ?? "./.pglite";
  const lock = join(dir, "postmaster.pid");
  if (!existsSync(lock)) {
    console.log(`No lock file at ${lock}. Nothing to do.`);
    return;
  }
  rmSync(lock);
  console.log(`Removed ${lock}.`);
  console.log("Make sure no dev server is running before writing to the database.");
}
