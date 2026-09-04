import "server-only";

import { and, eq, isNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { sessions, users, type DbUser } from "@/db/schema";

/** Default sign-in lifetime. "Remember me" extends it to `REMEMBER_ME_DAYS`. */
export const SESSION_DAYS = 1;
export const REMEMBER_ME_DAYS = 30;

export type SessionRecord = typeof sessions.$inferSelect;

export type AuthenticatedUser = Pick<
  DbUser,
  "id" | "email" | "name" | "role" | "status" | "avatarMediaId" | "lastLoginAt"
> & { sessionId: string };

function expiryFor(remember: boolean): Date {
  const days = remember ? REMEMBER_ME_DAYS : SESSION_DAYS;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export async function createSession(input: {
  userId: string;
  remember?: boolean;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<SessionRecord> {
  const [record] = await db
    .insert(sessions)
    .values({
      userId: input.userId,
      expiresAt: expiryFor(Boolean(input.remember)),
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    })
    .returning();
  return record;
}

/**
 * Resolves a session id to its user, enforcing every reason a session may no
 * longer be valid: revoked, expired, or the account suspended since sign-in.
 *
 * This is the check that makes revocation real. The signed JWT carries only the
 * session id, so nothing a client holds can outlive this row.
 */
export async function resolveSession(sessionId: string): Promise<AuthenticatedUser | null> {
  if (!sessionId) return null;

  const [row] = await db
    .select({
      sessionId: sessions.id,
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      status: users.status,
      avatarMediaId: users.avatarMediaId,
      lastLoginAt: users.lastLoginAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.id, sessionId),
        isNull(sessions.revokedAt),
        sql`${sessions.expiresAt} > now()`,
        eq(users.status, "active"),
      ),
    )
    .limit(1);

  return row ?? null;
}

/** Best-effort activity stamp; failure here must never break a request. */
export async function touchSession(sessionId: string): Promise<void> {
  try {
    await db.update(sessions).set({ lastSeenAt: new Date() }).where(eq(sessions.id, sessionId));
  } catch {
    // Ignored: a missing activity timestamp is not worth failing a page render.
  }
}

export async function revokeSession(sessionId: string): Promise<void> {
  await db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, sessionId));
}

/**
 * Revokes every session for a user. Used on suspend, password change, and the
 * "sign out everywhere" control.
 */
export async function revokeAllSessions(userId: string, except?: string): Promise<number> {
  const result = await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(sessions.userId, userId),
        isNull(sessions.revokedAt),
        except ? sql`${sessions.id} <> ${except}` : undefined,
      ),
    );
  return (result as unknown as { rowCount?: number }).rowCount ?? 0;
}

export async function listSessions(userId: string): Promise<SessionRecord[]> {
  return db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)))
    .orderBy(sql`${sessions.lastSeenAt} desc`);
}

/** Housekeeping: drop rows that are expired or long revoked. */
export async function pruneSessions(): Promise<void> {
  await db
    .delete(sessions)
    .where(
      or(
        lt(sessions.expiresAt, new Date()),
        lt(sessions.revokedAt, new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)),
      ),
    );
}
