/**
 * Side-effecting guard. Import this BEFORE `../src/db` in any CLI script:
 *
 *   import "./preflight-guard";
 *   import { db } from "../src/db";
 *
 * ES module imports are hoisted and evaluated depth-first in source order, so
 * importing this first is the only reliable way to run the check before the
 * database module constructs a PGlite instance (which itself creates the lock
 * file we are trying to detect).
 */
import "dotenv/config";
import { assertLocalDatabaseAvailable } from "./preflight";

assertLocalDatabaseAvailable();
