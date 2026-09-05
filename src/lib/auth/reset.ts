import "server-only";

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, isNotNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { authTokens, users } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { revokeAllSessions } from "@/lib/auth/session";

/**
 * Password reset tokens.
 *
 * Only the SHA-256 of the token is stored, so a database leak cannot be
 * replayed against the reset endpoint. Tokens are single use, expire in an
 * hour, and every outstanding token for an account is invalidated as soon as
 * one is issued or consumed.
 */

const TTL_MINUTES = 60;

function digest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export type IssuedToken = { token: string; expiresAt: Date };

/**
 * Issues a reset token for an active account.
 *
 * Returns `null` when the address has no active account. The caller must show
 * the same message either way, so the form cannot be used to discover which
 * addresses have accounts.
 */
export async function issueResetToken(email: string): Promise<
  (IssuedToken & { userId: string; name: string; email: string }) | null
> {
  const [user] = await db
    .select()
    .from(users)
    .where(and(sql`lower(${users.email}) = lower(${email})`, eq(users.status, "active")))
    .limit(1);
  if (!user) return null;

  // 32 random bytes, base64url: 256 bits of entropy, URL safe.
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TTL_MINUTES * 60_000);

  await db.transaction(async (tx) => {
    // Requesting a new link invalidates any older one.
    await tx
      .delete(authTokens)
      .where(and(eq(authTokens.userId, user.id), eq(authTokens.purpose, "reset")));
    await tx.insert(authTokens).values({
      userId: user.id,
      tokenHash: digest(token),
      purpose: "reset",
      expiresAt,
    });
  });

  return { token, expiresAt, userId: user.id, name: user.name, email: user.email };
}

export type ResetOutcome =
  | { ok: true; userId: string; email: string }
  | { ok: false; reason: "invalid" | "expired" | "used" };

/**
 * Consumes a token and sets the new password.
 *
 * On success every existing session for the account is revoked: a reset is
 * usually a response to a suspected compromise, and leaving the attacker's
 * session alive would defeat the point.
 */
export async function consumeResetToken(
  token: string,
  newPassword: string,
): Promise<ResetOutcome> {
  const hashed = digest(token);

  const [row] = await db
    .select()
    .from(authTokens)
    .where(and(eq(authTokens.tokenHash, hashed), eq(authTokens.purpose, "reset")))
    .limit(1);

  // Compare again in constant time so a partial-index timing signal cannot be
  // used to probe stored hashes.
  if (!row || !timingSafeEqual(Buffer.from(row.tokenHash), Buffer.from(hashed))) {
    return { ok: false, reason: "invalid" };
  }
  if (row.usedAt) return { ok: false, reason: "used" };
  if (row.expiresAt.getTime() <= Date.now()) return { ok: false, reason: "expired" };

  const [user] = await db.select().from(users).where(eq(users.id, row.userId)).limit(1);
  if (!user || user.status !== "active") return { ok: false, reason: "invalid" };

  const passwordHash = await hashPassword(newPassword);

  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    await tx.update(authTokens).set({ usedAt: new Date() }).where(eq(authTokens.id, row.id));
  });

  await revokeAllSessions(user.id);
  return { ok: true, userId: user.id, email: user.email };
}

/** Housekeeping: drops tokens that are already used or past their expiry. */
export async function pruneResetTokens(): Promise<void> {
  await db
    .delete(authTokens)
    .where(or(lt(authTokens.expiresAt, new Date()), isNotNull(authTokens.usedAt)));
}
