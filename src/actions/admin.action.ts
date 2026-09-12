"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/dal";
import { recordAudit } from "@/lib/audit";
import { revalidateSiteContent } from "@/lib/cache";
import { UploadRejected } from "@/lib/storage";
import { fail, ok, runAction, type ActionResult } from "@/actions/result";
import {
  findMediaUsage,
  purgeMedia,
  replaceMedia,
  restoreMedia,
  trashMedia,
  updateMediaMeta,
  uploadMedia,
} from "@/services/admin/media.service";
import {
  addLeadNote,
  allLeadsForExport,
  assignLead,
  leadsToCsv,
  setLeadStatus,
} from "@/services/admin/leads.service";
import { deleteRedirect, upsertRedirect } from "@/services/admin/redirects.service";
import { getUser, otherOwnerCount, setUserRole, setUserStatus } from "@/services/admin/users.service";
import { revokeAllSessions } from "@/lib/auth/session";
import { SETTINGS_SCHEMA, setSetting, type SettingKey } from "@/services/settings.service";
import type { LeadStatus, Role, UserStatus } from "@/db/schema";

/* ---------------------------------------------------------------- media */

export async function uploadMediaAction(formData: FormData): Promise<ActionResult<{ id: string; url: string }>> {
  return runAction("media.upload", async () => {
    const user = await requirePermission("create", "media");
    const file = formData.get("file");
    if (!(file instanceof File)) return fail("Choose a file to upload.");

    try {
      const asset = await uploadMedia({
        file,
        userId: user.id,
        altEn: String(formData.get("altEn") ?? "") || undefined,
        altAr: String(formData.get("altAr") ?? "") || undefined,
      });
      await recordAudit({
        actorId: user.id,
        action: "media.uploaded",
        entityType: "media",
        entityId: asset.id,
        summary: `Uploaded ${asset.storageKey} (${Math.round(asset.sizeBytes / 1024)}KB)`,
      });
      revalidatePath("/dashboard/media");
      return ok({ id: asset.id, url: asset.url });
    } catch (error) {
      // A rejected upload is an expected outcome with a useful message, not a
      // server fault - surface the reason rather than a generic failure.
      if (error instanceof UploadRejected) return fail(error.message);
      throw error;
    }
  });
}

export async function updateMediaAction(input: unknown): Promise<ActionResult<void>> {
  return runAction("media.update", async () => {
    const schema = z.object({
      id: z.string().uuid(),
      altEn: z.string().nullable(),
      altAr: z.string().nullable(),
      captionEn: z.string().nullable(),
      captionAr: z.string().nullable(),
      focalX: z.number().min(0).max(1),
      focalY: z.number().min(0).max(1),
    });
    const parsed = schema.safeParse(input);
    if (!parsed.success) return fail("Those values could not be saved.");

    const user = await requirePermission("update", "media");
    const { id, ...rest } = parsed.data;
    await updateMediaMeta(id, rest);
    await recordAudit({
      actorId: user.id,
      action: "media.updated",
      entityType: "media",
      entityId: id,
      summary: "Updated media metadata",
    });
    revalidateSiteContent("media");
    return ok(undefined);
  });
}

export async function replaceMediaAction(formData: FormData): Promise<ActionResult<void>> {
  return runAction("media.replace", async () => {
    const user = await requirePermission("update", "media");
    const id = String(formData.get("id") ?? "");
    const file = formData.get("file");
    if (!(file instanceof File)) return fail("Choose a replacement file.");
    try {
      await replaceMedia(id, file, user.id);
      await recordAudit({
        actorId: user.id,
        action: "media.replaced",
        entityType: "media",
        entityId: id,
        summary: "Replaced media file",
      });
      revalidateSiteContent("media");
      return ok(undefined);
    } catch (error) {
      if (error instanceof UploadRejected) return fail(error.message);
      throw error;
    }
  });
}

export async function trashMediaAction(id: string): Promise<ActionResult<void>> {
  return runAction("media.trash", async () => {
    const user = await requirePermission("delete", "media");

    // Refuse while the asset is on a live page, and say exactly where.
    const usage = await findMediaUsage(id);
    if (usage.length > 0) {
      const where = usage.slice(0, 4).map((u) => `${u.type}: ${u.label}`).join(", ");
      return fail(
        `This asset is still used by ${usage.length} item${usage.length === 1 ? "" : "s"} (${where}). Replace or remove those references first.`,
      );
    }

    await trashMedia(id);
    await recordAudit({
      actorId: user.id,
      action: "media.trashed",
      entityType: "media",
      entityId: id,
      summary: "Moved media to trash",
    });
    revalidatePath("/dashboard/media");
    return ok(undefined);
  });
}

export async function restoreMediaAction(id: string): Promise<ActionResult<void>> {
  return runAction("media.restore", async () => {
    const user = await requirePermission("update", "media");
    await restoreMedia(id);
    await recordAudit({
      actorId: user.id,
      action: "media.restored",
      entityType: "media",
      entityId: id,
      summary: "Restored media from trash",
    });
    revalidatePath("/dashboard/media");
    return ok(undefined);
  });
}

export async function purgeMediaAction(id: string): Promise<ActionResult<void>> {
  return runAction("media.purge", async () => {
    const user = await requirePermission("delete", "media");
    const usage = await findMediaUsage(id);
    if (usage.length > 0) return fail("This asset is still in use and cannot be deleted.");
    await purgeMedia(id);
    await recordAudit({
      actorId: user.id,
      action: "media.purged",
      entityType: "media",
      entityId: id,
      summary: "Permanently deleted media",
    });
    revalidatePath("/dashboard/media");
    return ok(undefined);
  });
}

/* ---------------------------------------------------------------- leads */

export async function setLeadStatusAction(id: string, status: string): Promise<ActionResult<void>> {
  return runAction("lead.status", async () => {
    const allowed: LeadStatus[] = ["new", "contacted", "qualified", "won", "lost", "spam"];
    if (!allowed.includes(status as LeadStatus)) return fail("Unknown status.");
    const user = await requirePermission("update", "lead");
    await setLeadStatus(id, status as LeadStatus);
    await recordAudit({
      actorId: user.id,
      action: "lead.status",
      entityType: "lead",
      entityId: id,
      summary: `Lead marked ${status}`,
    });
    revalidatePath("/dashboard/leads");
    return ok(undefined);
  });
}

export async function assignLeadAction(id: string, userId: string | null): Promise<ActionResult<void>> {
  return runAction("lead.assign", async () => {
    const user = await requirePermission("assign", "lead");
    await assignLead(id, userId);
    await recordAudit({
      actorId: user.id,
      action: "lead.assigned",
      entityType: "lead",
      entityId: id,
      summary: userId ? `Lead assigned to ${userId}` : "Lead unassigned",
    });
    revalidatePath("/dashboard/leads");
    return ok(undefined);
  });
}

export async function addLeadNoteAction(id: string, body: string): Promise<ActionResult<void>> {
  return runAction("lead.note", async () => {
    const trimmed = body.trim();
    if (!trimmed) return fail("Write a note first.");
    const user = await requirePermission("update", "lead");
    await addLeadNote(id, user.id, trimmed);
    revalidatePath(`/dashboard/leads/${id}`);
    return ok(undefined);
  });
}

export async function exportLeadsAction(): Promise<ActionResult<{ csv: string; filename: string }>> {
  return runAction("lead.export", async () => {
    // Export is a bulk data extraction, so it needs its own capability rather
    // than riding on "read".
    const user = await requirePermission("export", "lead");
    const rows = await allLeadsForExport();
    await recordAudit({
      actorId: user.id,
      action: "lead.exported",
      entityType: "lead",
      summary: `Exported ${rows.length} leads as CSV`,
    });
    return ok({
      csv: leadsToCsv(rows),
      filename: `nawa-leads-${new Date().toISOString().slice(0, 10)}.csv`,
    });
  });
}

/* ------------------------------------------------------------- redirects */

export async function saveRedirectAction(input: unknown): Promise<ActionResult<void>> {
  return runAction("redirect.save", async () => {
    const schema = z.object({
      id: z.string().uuid().optional(),
      source: z.string().trim().min(1),
      destination: z.string().trim().min(1),
      statusCode: z.number().int().refine((v) => v === 301 || v === 302 || v === 307 || v === 308),
      active: z.boolean(),
      note: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(input);
    if (!parsed.success) return fail("Check the source, destination and status code.");

    const user = await requirePermission(parsed.data.id ? "update" : "create", "redirect");
    const result = await upsertRedirect(parsed.data);
    if (!result.ok) return fail(result.error);

    await recordAudit({
      actorId: user.id,
      action: "redirect.saved",
      entityType: "redirect",
      summary: `${parsed.data.source} -> ${parsed.data.destination}`,
    });
    revalidatePath("/dashboard/redirects");
    return ok(undefined);
  });
}

export async function deleteRedirectAction(id: string): Promise<ActionResult<void>> {
  return runAction("redirect.delete", async () => {
    const user = await requirePermission("delete", "redirect");
    await deleteRedirect(id);
    await recordAudit({
      actorId: user.id,
      action: "redirect.deleted",
      entityType: "redirect",
      entityId: id,
      summary: "Deleted redirect",
    });
    revalidatePath("/dashboard/redirects");
    return ok(undefined);
  });
}

/* -------------------------------------------------------------- settings */

export async function saveSettingsAction(input: unknown): Promise<ActionResult<void>> {
  return runAction("settings.save", async () => {
    const user = await requirePermission("update", "settings");

    const parsed = z.record(z.string(), z.unknown()).safeParse(input);
    if (!parsed.success) return fail("Those settings could not be saved.");

    const fieldErrors: Record<string, string> = {};
    const valid: [SettingKey, unknown][] = [];

    for (const [key, value] of Object.entries(parsed.data)) {
      if (!(key in SETTINGS_SCHEMA)) continue;
      const schema = SETTINGS_SCHEMA[key as SettingKey];
      const check = schema.safeParse(value);
      if (check.success) valid.push([key as SettingKey, check.data]);
      else fieldErrors[key] = check.error.issues[0]?.message ?? "Invalid value";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return fail("Please correct the highlighted settings.", fieldErrors);
    }

    for (const [key, value] of valid) {
      await setSetting(key, value as never, user.id);
    }

    await recordAudit({
      actorId: user.id,
      action: "settings.updated",
      entityType: "settings",
      summary: `Updated ${valid.length} setting${valid.length === 1 ? "" : "s"}`,
      metadata: { keys: valid.map(([k]) => k) },
    });

    revalidateSiteContent("settings");
    return ok(undefined);
  });
}

/* ------------------------------------------------------------ staff users */

/**
 * Role and status changes for staff accounts.
 *
 * Two rules are enforced here rather than in the UI, because the UI is only a
 * courtesy: nobody may change their own role or status (which would let an
 * admin promote themselves out of every check), and the last active owner can
 * never be demoted or suspended (which would lock the owner-only settings away
 * from everyone permanently).
 */
export async function setUserRoleAction(id: string, role: string): Promise<ActionResult<void>> {
  return runAction("user.role", async () => {
    const allowed: Role[] = ["owner", "admin", "editor", "author", "seo", "viewer"];
    if (!allowed.includes(role as Role)) return fail("Unknown role.");

    const target = await getUser(id);
    if (!target) return fail("That account no longer exists.");

    const user = await requirePermission("update", "user", { targetRole: target.role });
    if (user.id === id) return fail("You cannot change your own role.");
    if (target.role === "owner" && role !== "owner" && (await otherOwnerCount(id)) === 0) {
      return fail("This is the last owner. Promote another owner first.");
    }

    await setUserRole(id, role as Role);
    await recordAudit({
      actorId: user.id,
      action: "user.role",
      entityType: "user",
      entityId: id,
      summary: `Changed ${target.email} from ${target.role} to ${role}`,
    });
    revalidatePath("/dashboard/users");
    return ok(undefined);
  });
}

export async function setUserStatusAction(id: string, status: string): Promise<ActionResult<void>> {
  return runAction("user.status", async () => {
    const allowed: UserStatus[] = ["invited", "active", "suspended"];
    if (!allowed.includes(status as UserStatus)) return fail("Unknown status.");

    const target = await getUser(id);
    if (!target) return fail("That account no longer exists.");

    const user = await requirePermission("update", "user", { targetRole: target.role });
    if (user.id === id) return fail("You cannot change your own status.");
    if (target.role === "owner" && status !== "active" && (await otherOwnerCount(id)) === 0) {
      return fail("This is the last active owner. Promote another owner first.");
    }

    await setUserStatus(id, status as UserStatus);

    // Suspension must take effect immediately, not at the next token refresh.
    if (status !== "active") await revokeAllSessions(id);

    await recordAudit({
      actorId: user.id,
      action: "user.status",
      entityType: "user",
      entityId: id,
      summary: `Set ${target.email} to ${status}${status !== "active" ? " and signed them out" : ""}`,
    });
    revalidatePath("/dashboard/users");
    return ok(undefined);
  });
}

export async function revokeUserSessionsAction(id: string): Promise<ActionResult<number>> {
  return runAction("user.revoke", async () => {
    const target = await getUser(id);
    if (!target) return fail("That account no longer exists.");
    const user = await requirePermission("update", "user", { targetRole: target.role });
    const count = await revokeAllSessions(id);
    await recordAudit({
      actorId: user.id,
      action: "user.sessions.revoked",
      entityType: "user",
      entityId: id,
      summary: `Signed ${target.email} out of ${count} session${count === 1 ? "" : "s"}`,
    });
    revalidatePath("/dashboard/users");
    return ok(count);
  });
}
