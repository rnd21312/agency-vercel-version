/**
 * Destroys the local embedded database and rebuilds it from migrations.
 * Refuses to touch a real Postgres server - dropping a production database is
 * not something a convenience script should be able to do.
 */
import "dotenv/config";
import { rmSync } from "node:fs";

if (process.env.DATABASE_URL) {
  console.error(
    "db:reset only manages the local embedded database.\n" +
      "DATABASE_URL is set, so this would target a real server. Refusing.\n" +
      "Drop and recreate that database with your own tooling, then run `npm run db:migrate`.",
  );
  process.exit(1);
}

const dir = process.env.PGLITE_DIR ?? "./.pglite";
rmSync(dir, { recursive: true, force: true });
console.log(`Removed ${dir}. Run \`npm run db:migrate\` to rebuild.`);
