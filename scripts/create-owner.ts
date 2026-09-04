/**
 * Creates the first Owner account.
 *
 * Usage:
 *   npm run db:create-owner
 *
 * Reads OWNER_EMAIL, OWNER_NAME and (optionally) OWNER_PASSWORD from the
 * environment. When OWNER_PASSWORD is absent a strong password is generated and
 * printed exactly once - it is never written to a file, a log, or the database
 * in recoverable form.
 *
 * The command refuses to run when an owner already exists, so it cannot be used
 * to quietly mint a second privileged account.
 */
import "dotenv/config";
import "./preflight-guard";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";

import { closeDatabase, db } from "../src/db";
import { users } from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";
import { recordAudit } from "../src/lib/audit";

/** Ambiguous characters (O/0, l/1) omitted so the password can be read aloud. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789-_";

function generatePassword(length = 24): string {
  const bytes = randomBytes(length * 2);
  let out = "";
  for (let i = 0; out.length < length && i < bytes.length; i++) {
    const index = bytes[i]! % ALPHABET.length;
    out += ALPHABET[index];
  }
  return out;
}

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const name = process.env.OWNER_NAME?.trim() || "Owner";

  if (!email) {
    console.error("OWNER_EMAIL is required. Set it in .env, then rerun.");
    process.exit(1);
  }

  const [existingOwner] = await db.select().from(users).where(eq(users.role, "owner")).limit(1);
  if (existingOwner) {
    console.error(
      `An owner already exists (${existingOwner.email}).\n` +
        "Refusing to create another. Promote a user from the dashboard instead.",
    );
    process.exit(1);
  }

  const [clash] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1);
  if (clash) {
    console.error(`A user with ${email} already exists. Choose a different OWNER_EMAIL.`);
    process.exit(1);
  }

  const supplied = process.env.OWNER_PASSWORD?.trim();
  if (supplied && supplied.length < 12) {
    console.error("OWNER_PASSWORD must be at least 12 characters.");
    process.exit(1);
  }
  const password = supplied || generatePassword();

  const [owner] = await db
    .insert(users)
    .values({
      email,
      name,
      role: "owner",
      status: "active",
      passwordHash: await hashPassword(password),
      emailVerifiedAt: new Date(),
    })
    .returning();

  await recordAudit({
    actorId: owner.id,
    action: "user.created",
    entityType: "user",
    entityId: owner.id,
    summary: `Owner account ${email} created via bootstrap CLI`,
  });

  console.log("\nOwner account created.");
  console.log(`  Email: ${email}`);
  if (supplied) {
    console.log("  Password: (the OWNER_PASSWORD you supplied)");
  } else {
    console.log(`  Password: ${password}`);
    console.log("\n  ^ Shown once and never stored in plain text. Save it now.");
  }
  console.log("\nSign in at /dashboard/login, then remove OWNER_PASSWORD from .env.\n");
  await closeDatabase();
}

main()
  .then(() => process.exit(0))
  .catch(async (error) => {
    console.error(error);
    // Release the lock even on failure, otherwise the next run is blocked.
    await closeDatabase().catch(() => {});
    process.exit(1);
  });
