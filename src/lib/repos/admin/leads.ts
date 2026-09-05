import "server-only";

import { and, desc, eq, sql, type SQL } from "drizzle-orm";

import { db } from "@/db";
import { leadNotes, leads, users, type LeadStatus } from "@/db/schema";

/** Lead queries for the dashboard inbox. */

export const LEADS_PAGE_SIZE = 25;

export async function listLeads(filters: {
  q?: string;
  status?: LeadStatus | "all";
  assignedTo?: string;
  page?: number;
  perPage?: number;
}) {
  const { q, status = "all", assignedTo } = filters;
  const perPage = filters.perPage ?? LEADS_PAGE_SIZE;
  const page = Math.max(1, filters.page ?? 1);

  const conditions: SQL[] = [];
  if (status !== "all") conditions.push(eq(leads.status, status));
  if (assignedTo) conditions.push(eq(leads.assignedTo, assignedTo));
  if (q?.trim()) {
    const like = `%${q.trim().replace(/[%_]/g, (m) => `\\${m}`)}%`;
    conditions.push(
      sql`(${leads.name} ilike ${like} or ${leads.email} ilike ${like}
        or coalesce(${leads.company}, '') ilike ${like} or ${leads.message} ilike ${like})`,
    );
  }

  const where = conditions.length ? and(...conditions) : undefined;
  const [countRow] = await db.select({ total: sql<number>`count(*)::int` }).from(leads).where(where);

  const items = await db
    .select({
      id: leads.id,
      name: leads.name,
      email: leads.email,
      company: leads.company,
      budget: leads.budget,
      message: leads.message,
      status: leads.status,
      locale: leads.locale,
      createdAt: leads.createdAt,
      notifiedAt: leads.notifiedAt,
      notifyError: leads.notifyError,
      assigneeName: users.name,
      assignedTo: leads.assignedTo,
    })
    .from(leads)
    .leftJoin(users, eq(users.id, leads.assignedTo))
    .where(where)
    .orderBy(desc(leads.createdAt))
    .limit(perPage)
    .offset((page - 1) * perPage);

  const total = Number(countRow?.total ?? 0);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function countLeadsByStatus() {
  const rows = await db
    .select({ status: leads.status, count: sql<number>`count(*)::int` })
    .from(leads)
    .groupBy(leads.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.count])) as Partial<
    Record<LeadStatus, number>
  >;
}

export async function getLead(id: string) {
  const [lead] = await db.select().from(leads).where(eq(leads.id, id)).limit(1);
  if (!lead) return null;
  const notes = await db
    .select({
      id: leadNotes.id,
      body: leadNotes.body,
      createdAt: leadNotes.createdAt,
      authorName: users.name,
    })
    .from(leadNotes)
    .leftJoin(users, eq(users.id, leadNotes.authorId))
    .where(eq(leadNotes.leadId, id))
    .orderBy(desc(leadNotes.createdAt));
  return { lead, notes };
}

export async function setLeadStatus(id: string, status: LeadStatus): Promise<void> {
  await db.update(leads).set({ status, updatedAt: new Date() }).where(eq(leads.id, id));
}

export async function assignLead(id: string, userId: string | null): Promise<void> {
  await db.update(leads).set({ assignedTo: userId, updatedAt: new Date() }).where(eq(leads.id, id));
}

export async function addLeadNote(leadId: string, authorId: string, body: string): Promise<void> {
  await db.insert(leadNotes).values({ leadId, authorId, body });
}

/**
 * CSV export.
 *
 * Every field is quoted and internal quotes doubled. Values that begin with
 * `=`, `+`, `-` or `@` are prefixed with an apostrophe: without that, a lead
 * who types `=cmd|...` into the message field turns the export into a formula
 * that executes when a colleague opens it in a spreadsheet.
 */
export function leadsToCsv(
  rows: {
    name: string;
    email: string;
    company: string | null;
    budget: string | null;
    message: string;
    status: string;
    createdAt: Date;
  }[],
): string {
  const escape = (value: unknown): string => {
    const text = value === null || value === undefined ? "" : String(value);
    const guarded = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${guarded.replace(/"/g, '""')}"`;
  };

  const header = ["Name", "Email", "Company", "Budget", "Message", "Status", "Received"];
  const lines = [header.map(escape).join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.name,
        row.email,
        row.company,
        row.budget,
        row.message,
        row.status,
        row.createdAt.toISOString(),
      ]
        .map(escape)
        .join(","),
    );
  }
  return lines.join("\r\n");
}

export async function allLeadsForExport() {
  return db
    .select({
      name: leads.name,
      email: leads.email,
      company: leads.company,
      budget: leads.budget,
      message: leads.message,
      status: leads.status,
      createdAt: leads.createdAt,
    })
    .from(leads)
    .orderBy(desc(leads.createdAt));
}

/** Leads whose notification email failed, surfaced on the dashboard. */
export async function undeliveredLeadCount(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(leads)
    .where(sql`${leads.notifiedAt} is null and ${leads.notifyError} is not null`);
  return Number(row?.count ?? 0);
}
