"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/dal";
import { recordAudit } from "@/lib/audit";
import { revalidateProjects } from "@/lib/cache";
import { slugify } from "@/lib/slug";
import { safeExternalUrl } from "@/lib/safe-redirect";
import { fail, ok, runAction, type ActionResult } from "@/lib/actions/result";
import {
  createProject,
  duplicateProject,
  getProjectForEditor,
  getRevisionSnapshot,
  purgeProject,
  reorderProjects,
  restoreProject,
  saveProject,
  setProjectStatus,
  snapshotProject,
  trashProject,
  type ProjectInput,
} from "@/lib/repos/admin/projects";

/**
 * Project mutations.
 *
 * Every action starts with `requirePermission`, which resolves the session and
 * asserts the capability in one step so an action cannot do the first without
 * the second. Nothing here trusts a hidden form field for authorisation.
 */

const localeText = z.object({ title: z.string().trim().min(1, "Required"), summary: z.string().trim() });

const saveSchema = z.object({
  id: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(1, "A slug is required")
    .transform((value) => slugify(value))
    .refine((value) => value.length > 0, "Slug must contain letters or numbers"),
  clientId: z.string().uuid().nullable(),
  year: z.number().int().min(1900).max(2200).nullable(),
  coverMediaId: z.string().uuid().nullable(),
  featured: z.boolean(),
  explorePriority: z.number().int().min(0).max(999),
  externalUrl: z.string().trim().nullable(),
  credits: z.array(z.object({ role: z.string().trim(), name: z.string().trim() })),
  translations: z.object({ en: localeText, ar: localeText }),
  sections: z.array(z.object({ type: z.string(), data: z.record(z.string(), z.unknown()) })),
  mediaIds: z.array(z.string().uuid()),
  serviceIds: z.array(z.string().uuid()),
  tagIds: z.array(z.string().uuid()),
  categoryIds: z.array(z.string().uuid()),
  hashtags: z.array(z.string()),
  seo: z.object({
    en: z.object({
      title: z.string().nullable(),
      description: z.string().nullable(),
      noIndex: z.boolean(),
      ogMediaId: z.string().uuid().nullable(),
      canonicalUrl: z.string().nullable(),
    }),
    ar: z.object({
      title: z.string().nullable(),
      description: z.string().nullable(),
      noIndex: z.boolean(),
      ogMediaId: z.string().uuid().nullable(),
      canonicalUrl: z.string().nullable(),
    }),
  }),
});

export async function createProjectAction(formData: FormData): Promise<ActionResult<never>> {
  const result = await runAction("project.create", async () => {
    const user = await requirePermission("create", "project");
    const titleEn = String(formData.get("titleEn") ?? "").trim();
    const titleAr = String(formData.get("titleAr") ?? "").trim();
    if (!titleEn && !titleAr) return fail("Enter a title in at least one language.");

    const id = await createProject({
      slug: slugify(titleEn || titleAr),
      titleEn: titleEn || titleAr,
      titleAr: titleAr || titleEn,
      userId: user.id,
    });

    await recordAudit({
      actorId: user.id,
      action: "project.created",
      entityType: "project",
      entityId: id,
      summary: `Created project "${titleEn || titleAr}"`,
    });

    return ok(id);
  });

  // Redirect outside the try/catch: it signals by throwing.
  if (result.ok) redirect(`/dashboard/portfolio/${result.data}`);
  return result as ActionResult<never>;
}

export async function saveProjectAction(input: unknown): Promise<ActionResult<{ savedAt: string }>> {
  return runAction("project.save", async () => {
    const parsed = saveSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        fieldErrors[issue.path.join(".")] ??= issue.message;
      }
      return fail("Please correct the highlighted fields.", fieldErrors);
    }

    const existing = await getProjectForEditor(parsed.data.id);
    if (!existing) return fail("That project no longer exists.");

    const user = await requirePermission("update", "project", {
      ownerId: existing.project.createdBy,
    });

    // An editor-supplied URL is validated before it is stored, so a
    // `javascript:` link can never be persisted and later rendered.
    const externalUrl = parsed.data.externalUrl ? safeExternalUrl(parsed.data.externalUrl) : null;
    if (parsed.data.externalUrl && !externalUrl) {
      return fail("Please correct the highlighted fields.", {
        externalUrl: "Enter a valid http(s) address.",
      });
    }

    const payload: ProjectInput = { ...parsed.data, externalUrl };
    await saveProject(parsed.data.id, payload, user.id);

    // A published project's public pages must reflect the edit immediately.
    if (existing.project.status === "published") revalidateProjects(parsed.data.slug);

    return ok({ savedAt: new Date().toISOString() });
  });
}

const statusSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["submit", "publish", "unpublish", "schedule", "archive"]),
  scheduledFor: z.string().datetime().optional(),
});

export async function changeProjectStatusAction(input: unknown): Promise<ActionResult<string>> {
  return runAction("project.status", async () => {
    const parsed = statusSchema.safeParse(input);
    if (!parsed.success) return fail("Unsupported status change.");
    const { id, action } = parsed.data;

    const existing = await getProjectForEditor(id);
    if (!existing) return fail("That project no longer exists.");

    // Submitting for review only needs `update`; everything else is publishing.
    const capability = action === "submit" ? "update" : "publish";
    const user = await requirePermission(capability, "project", {
      ownerId: existing.project.createdBy,
    });

    await snapshotProject(id, user.id, `Before ${action}`);

    switch (action) {
      case "submit":
        await setProjectStatus(id, { status: "in_review" }, user.id);
        break;
      case "publish":
        await setProjectStatus(id, { status: "published", publishedAt: new Date(), scheduledFor: null }, user.id);
        break;
      case "unpublish":
        await setProjectStatus(id, { status: "draft", publishedAt: null }, user.id);
        break;
      case "schedule": {
        if (!parsed.data.scheduledFor) return fail("Choose a date and time to publish.");
        const when = new Date(parsed.data.scheduledFor);
        if (when.getTime() <= Date.now()) return fail("Choose a time in the future.");
        await setProjectStatus(id, { status: "scheduled", scheduledFor: when }, user.id);
        break;
      }
      case "archive":
        await setProjectStatus(id, { status: "archived", publishedAt: null }, user.id);
        break;
    }

    await recordAudit({
      actorId: user.id,
      action: `project.${action}`,
      entityType: "project",
      entityId: id,
      summary: `${action} project "${existing.project.slug}"`,
    });

    revalidateProjects(existing.project.slug);
    return ok(action);
  });
}

export async function trashProjectAction(id: string): Promise<ActionResult<void>> {
  return runAction("project.trash", async () => {
    const existing = await getProjectForEditor(id);
    if (!existing) return fail("That project no longer exists.");
    const user = await requirePermission("delete", "project", {
      ownerId: existing.project.createdBy,
    });

    await trashProject(id, user.id);
    await recordAudit({
      actorId: user.id,
      action: "project.trashed",
      entityType: "project",
      entityId: id,
      summary: `Moved project "${existing.project.slug}" to trash`,
    });
    revalidateProjects(existing.project.slug);
    return ok(undefined);
  });
}

export async function restoreProjectAction(id: string): Promise<ActionResult<void>> {
  return runAction("project.restore", async () => {
    const user = await requirePermission("update", "project", { ownerId: null });
    await restoreProject(id, user.id);
    await recordAudit({
      actorId: user.id,
      action: "project.restored",
      entityType: "project",
      entityId: id,
      summary: "Restored project from trash",
    });
    revalidateProjects();
    return ok(undefined);
  });
}

export async function purgeProjectAction(id: string): Promise<ActionResult<void>> {
  return runAction("project.purge", async () => {
    // Permanent deletion is owner/admin territory, never an author's own action.
    const user = await requirePermission("delete", "project", { ownerId: null });
    const existing = await getProjectForEditor(id);
    await purgeProject(id);
    await recordAudit({
      actorId: user.id,
      action: "project.purged",
      entityType: "project",
      entityId: id,
      summary: `Permanently deleted project "${existing?.project.slug ?? id}"`,
    });
    revalidateProjects();
    return ok(undefined);
  });
}

export async function duplicateProjectAction(id: string): Promise<ActionResult<never>> {
  const result = await runAction("project.duplicate", async () => {
    const user = await requirePermission("create", "project");
    const newId = await duplicateProject(id, user.id);
    if (!newId) return fail("That project no longer exists.");
    await recordAudit({
      actorId: user.id,
      action: "project.duplicated",
      entityType: "project",
      entityId: newId,
      summary: `Duplicated project ${id}`,
    });
    return ok(newId);
  });

  if (result.ok) redirect(`/dashboard/portfolio/${result.data}`);
  return result as ActionResult<never>;
}

export async function restoreProjectRevisionAction(
  projectId: string,
  revisionId: string,
): Promise<ActionResult<void>> {
  return runAction("project.revision.restore", async () => {
    const existing = await getProjectForEditor(projectId);
    if (!existing) return fail("That project no longer exists.");
    const user = await requirePermission("update", "project", {
      ownerId: existing.project.createdBy,
    });

    const revision = await getRevisionSnapshot(revisionId);
    if (!revision || revision.entityId !== projectId) return fail("That revision no longer exists.");

    // Snapshot the current state first, so restoring is itself undoable.
    await snapshotProject(projectId, user.id, "Before restore");

    const snapshot = revision.snapshot as unknown as Awaited<ReturnType<typeof getProjectForEditor>>;
    if (!snapshot) return fail("That revision could not be read.");

    await saveProject(
      projectId,
      {
        slug: snapshot.project.slug,
        clientId: snapshot.project.clientId,
        year: snapshot.project.year,
        coverMediaId: snapshot.project.coverMediaId,
        featured: snapshot.project.featured,
        explorePriority: snapshot.project.explorePriority,
        externalUrl: snapshot.project.externalUrl,
        credits: snapshot.project.credits ?? [],
        translations: {
          en: {
            title: snapshot.translations.en?.title ?? snapshot.project.slug,
            summary: snapshot.translations.en?.summary ?? "",
          },
          ar: {
            title: snapshot.translations.ar?.title ?? snapshot.project.slug,
            summary: snapshot.translations.ar?.summary ?? "",
          },
        },
        sections: snapshot.sections.map((s) => ({ type: s.type, data: s.data })),
        mediaIds: snapshot.media.map((m) => m.mediaId),
        serviceIds: snapshot.serviceIds,
        tagIds: snapshot.tagIds,
        categoryIds: snapshot.categoryIds,
        hashtags: snapshot.hashtags.map((h) => h.label),
        seo: {
          en: {
            title: snapshot.seo.en?.title ?? null,
            description: snapshot.seo.en?.description ?? null,
            noIndex: snapshot.seo.en?.noIndex ?? false,
            ogMediaId: snapshot.seo.en?.ogMediaId ?? null,
            canonicalUrl: snapshot.seo.en?.canonicalUrl ?? null,
          },
          ar: {
            title: snapshot.seo.ar?.title ?? null,
            description: snapshot.seo.ar?.description ?? null,
            noIndex: snapshot.seo.ar?.noIndex ?? false,
            ogMediaId: snapshot.seo.ar?.ogMediaId ?? null,
            canonicalUrl: snapshot.seo.ar?.canonicalUrl ?? null,
          },
        },
      },
      user.id,
    );

    await recordAudit({
      actorId: user.id,
      action: "project.revision.restored",
      entityType: "project",
      entityId: projectId,
      summary: `Restored a revision of "${snapshot.project.slug}"`,
    });

    revalidateProjects(snapshot.project.slug);
    return ok(undefined);
  });
}

export async function reorderProjectsAction(orderedIds: string[]): Promise<ActionResult<void>> {
  return runAction("project.reorder", async () => {
    const user = await requirePermission("update", "project", { ownerId: null });
    await reorderProjects(orderedIds);
    await recordAudit({
      actorId: user.id,
      action: "project.reordered",
      entityType: "project",
      summary: `Reordered ${orderedIds.length} projects`,
    });
    revalidateProjects();
    return ok(undefined);
  });
}
