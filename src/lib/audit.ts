import "server-only";

import { desc, eq, sql } from "drizzle-orm";

import { db } from "@/db";
import { auditEvents, users } from "@/db/schema";
import { logger } from "@/lib/logger";

export type AuditInput = {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
};

/**
 * Appends an audit record.
 *
 * ponytail: deliberately non-throwing. An audit write failing must not turn a
 * successful sign-in or publish into a 500. The failure is logged at error
 * level instead. If this system ever needs tamper-evident, guaranteed audit
 * (a compliance requirement, say), make the write part of the caller's
 * transaction and let it fail the operation.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await db.insert(auditEvents).values({
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      ip: input.ip ?? null,
    });
  } catch (error) {
    logger.error("failed to write audit event", { action: input.action, error });
  }
}

export type AuditRow = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: Date;
  actorName: string | null;
};

export async function listAuditEvents(options: {
  limit?: number;
  offset?: number;
  entityType?: string;
  entityId?: string;
  actorId?: string;
} = {}): Promise<AuditRow[]> {
  const { limit = 25, offset = 0 } = options;
  const conditions = [
    options.entityType ? eq(auditEvents.entityType, options.entityType) : undefined,
    options.entityId ? eq(auditEvents.entityId, options.entityId) : undefined,
    options.actorId ? eq(auditEvents.actorId, options.actorId) : undefined,
  ].filter(Boolean);

  return db
    .select({
      id: auditEvents.id,
      action: auditEvents.action,
      entityType: auditEvents.entityType,
      entityId: auditEvents.entityId,
      summary: auditEvents.summary,
      createdAt: auditEvents.createdAt,
      actorName: users.name,
    })
    .from(auditEvents)
    .leftJoin(users, eq(users.id, auditEvents.actorId))
    .where(conditions.length ? sql.join(conditions, sql` and `) : undefined)
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit)
    .offset(offset);
}
