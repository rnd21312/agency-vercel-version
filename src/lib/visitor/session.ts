import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { visitorSessions, visitorUsers } from "@/db/schema-social";
import { env } from "@/lib/env";

/**
 * Visitor sessions.
 *
 * Deliberately a separate mechanism from the staff Auth.js session, with its
 * own cookie name, its own table and its own resolver. A visitor session can
 * never be presented as a staff session because `getCurrentUser` (staff) only
 * ever reads `users`, and this module only ever reads `visitor_users`. There is
 * no shared field a forged cookie could exploit to cross the boundary.
 *
 * The cookie carries `<sessionId>.<hmac>`. The HMAC means a guessed or tampered
 * id is rejected before a database query, and the row itself is still the
 * authority, so revoking it logs the visitor out on their next request.
 */

const COOKIE = "nawa_visitor";
const SESSION_DAYS = 30;

function sign(value: string): string {
  return createHmac("sha256", env.AUTH_SECRET).update(value).digest("base64url");
}

function verify(value: string, signature: string): boolean {
  const expected = sign(value);
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  // Length check first: timingSafeEqual throws on a length mismatch.
  return a.length === b.length && timingSafeEqual(a, b);
}

export type VisitorIdentity = {
  id: string;
  name: string;
  handle: string;
  email: string;
  sessionId: string;
  emailVerified: boolean;
};

export async function createVisitorSession(input: {
  visitorId: string;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<string> {
  const [row] = await db
    .insert(visitorSessions)
    .values({
      visitorId: input.visitorId,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 86_400_000),
      ip: input.ip ?? null,
      userAgent: input.userAgent ?? null,
    })
    .returning();

  const store = await cookies();
  store.set(COOKIE, `${row.id}.${sign(row.id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    expires: row.expiresAt,
  });

  return row.id;
}

/**
 * Resolves the current visitor, or null.
 *
 * `cache` dedupes within a request. A suspended account resolves to null, so a
 * suspension takes effect immediately rather than at cookie expiry.
 */
export const getVisitor = cache(async (): Promise<VisitorIdentity | null> => {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return null;

  const separator = raw.lastIndexOf(".");
  if (separator <= 0) return null;
  const id = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  if (!verify(id, signature)) return null;

  const [row] = await db
    .select({
      sessionId: visitorSessions.id,
      id: visitorUsers.id,
      name: visitorUsers.name,
      handle: visitorUsers.handle,
      email: visitorUsers.email,
      emailVerifiedAt: visitorUsers.emailVerifiedAt,
    })
    .from(visitorSessions)
    .innerJoin(visitorUsers, eq(visitorUsers.id, visitorSessions.visitorId))
    .where(
      and(
        eq(visitorSessions.id, id),
        isNull(visitorSessions.revokedAt),
        sql`${visitorSessions.expiresAt} > now()`,
        // Unverified visitors may sign in and browse; gating is done per action.
        or(eq(visitorUsers.status, "active"), eq(visitorUsers.status, "unverified")),
        isNull(visitorUsers.deletionRequestedAt),
      ),
    )
    .limit(1);

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    handle: row.handle,
    email: row.email,
    sessionId: row.sessionId,
    emailVerified: row.emailVerifiedAt !== null,
  };
});

/** Throwing variant for server actions that require an account. */
export class VisitorAuthRequiredError extends Error {
  readonly status = 401;
  constructor() {
    super("Sign in to continue.");
    this.name = "VisitorAuthRequiredError";
  }
}

export async function requireVisitor(): Promise<VisitorIdentity> {
  const visitor = await getVisitor();
  if (!visitor) throw new VisitorAuthRequiredError();
  return visitor;
}

export async function revokeVisitorSession(sessionId: string): Promise<void> {
  await db
    .update(visitorSessions)
    .set({ revokedAt: new Date() })
    .where(eq(visitorSessions.id, sessionId));
}

export async function clearVisitorCookie(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}

/** "Sign out everywhere" for the visitor's account settings. */
export async function revokeAllVisitorSessions(visitorId: string, except?: string): Promise<number> {
  const result = await db
    .update(visitorSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(visitorSessions.visitorId, visitorId),
        isNull(visitorSessions.revokedAt),
        except ? sql`${visitorSessions.id} <> ${except}` : undefined,
      ),
    );
  return (result as unknown as { rowCount?: number }).rowCount ?? 0;
}

export async function listVisitorSessions(visitorId: string) {
  return db
    .select()
    .from(visitorSessions)
    .where(and(eq(visitorSessions.visitorId, visitorId), isNull(visitorSessions.revokedAt)))
    .orderBy(sql`${visitorSessions.lastSeenAt} desc`);
}

export async function pruneVisitorSessions(): Promise<void> {
  await db
    .delete(visitorSessions)
    .where(
      or(
        lt(visitorSessions.expiresAt, new Date()),
        lt(visitorSessions.revokedAt, new Date(Date.now() - 30 * 86_400_000)),
      ),
    );
}
