/**
 * Applies every versioned migration in ./drizzle to the configured database.
 * Works against both drivers, so the exact SQL verified locally is the SQL
 * that runs in production.
 */
import "dotenv/config";
import "./preflight-guard";
import { migrate as migratePg } from "drizzle-orm/node-postgres/migrator";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

const folder = "./drizzle";

async function main() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const pool = new Pool({ connectionString: url });
    await migratePg(drizzlePg(pool), { migrationsFolder: folder });
    await pool.end();
    console.log("migrations applied to postgres server");
    return;
  }
  const dir = process.env.PGLITE_DIR ?? "./.pglite";
  const client = new PGlite(dir);
  await migratePglite(drizzlePglite(client), { migrationsFolder: folder });
  await client.close();
  console.log(`migrations applied to embedded pglite database at ${dir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
