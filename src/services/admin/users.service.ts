import "server-only";

import { and, desc, eq, isNull, ne, sql } from "drizzle-orm";

import { db } from "@/db";
import { auditEvents, sessions, users, type Role, type UserStatus } from "@/db/schema";

/** Staff account queries for the dashboard. Authorisation happens in actions. */

/** Everyone who can be assigned work. Suspended accounts are excluded. */
export async function listStaff() {
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(eq(users.status, "active"))
    .orderBy(users.name);
}

export async function listUsers() {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(users.name);

  // One grouped query rather than a count per user.
  const active = await db
    .select({ userId: sessions.userId, count: sql<number>`count(*)::int` })
    .from(sessions)
    .where(and(isNull(sessions.revokedAt), sql`${sessions.expiresAt} > now()`))
    .groupBy(sessions.userId);

  const byUser = new Map(active.map((r) => [r.userId, r.count]));
  return rows.map((row) => ({ ...row, activeSessions: byUser.get(row.id) ?? 0 }));
}

export async function getUser(id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

export async function setUserRole(id: string, role: Role): Promise<void> {
  await db.update(users).set({ role, updatedAt: new Date() }).where(eq(users.id, id));
}

export async function setUserStatus(id: string, status: UserStatus): Promise<void> {
  await db.update(users).set({ status, updatedAt: new Date() }).where(eq(users.id, id));
}

/**
 * How many owners remain besides this one.
 *
 * Used to refuse the last owner being demoted or suspended, which would lock
 * everyone out of owner-only settings with no way back in.
 */
export async function otherOwnerCount(exceptId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.role, "owner"), eq(users.status, "active"), ne(users.id, exceptId)));
  return Number(row?.count ?? 0);
}

export async function listAuditEvents(limit = 50) {
  return db
    .select({
      id: auditEvents.id,
      action: auditEvents.action,
      entityType: auditEvents.entityType,
      summary: auditEvents.summary,
      createdAt: auditEvents.createdAt,
      actorName: users.name,
    })
    .from(auditEvents)
    .leftJoin(users, eq(users.id, auditEvents.actorId))
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit);
}
