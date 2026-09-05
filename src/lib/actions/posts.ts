"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/dal";
import { recordAudit } from "@/lib/audit";
import { revalidatePosts } from "@/lib/cache";
import { sanitizeRichText } from "@/lib/sanitize";
import { slugify } from "@/lib/slug";
import { fail, ok, runAction, type ActionResult } from "@/lib/actions/result";
import {
  createPost,
  duplicatePost,
  getPostForEditor,
  purgePost,
  restorePost,
  savePost,
  setPostStatus,
  snapshotPost,
  trashPost,
} from "@/lib/repos/admin/posts";
import { createRedirectForSlugChange } from "@/lib/repos/admin/redirects";

/** Article mutations. Authors may only act on their own posts. */

const localeContent = z.object({
  title: z.string().trim().min(1, "Required"),
  excerpt: z.string().trim(),
  body: z.string(),
});

const seoLocale = z.object({
  title: z.string().nullable(),
  description: z.string().nullable(),
  noIndex: z.boolean(),
  ogMediaId: z.string().uuid().nullable(),
  canonicalUrl: z.string().nullable(),
});

const saveSchema = z.object({
  id: z.string().uuid(),
  slug: z
    .string()
    .trim()
    .min(1, "A slug is required")
    .transform(slugify)
    .refine((v) => v.length > 0, "Slug must contain letters or numbers"),
  authorId: z.string().uuid().nullable(),
  categoryId: z.string().uuid().nullable(),
  coverMediaId: z.string().uuid().nullable(),
  featured: z.boolean(),
  translations: z.object({ en: localeContent, ar: localeContent }),
  tagIds: z.array(z.string().uuid()),
  hashtags: z.array(z.string()),
  seo: z.object({ en: seoLocale, ar: seoLocale }),
});

export async function createPostAction(formData: FormData): Promise<ActionResult<never>> {
  const result = await runAction("post.create", async () => {
    const user = await requirePermission("create", "post");
    const titleEn = String(formData.get("titleEn") ?? "").trim();
    const titleAr = String(formData.get("titleAr") ?? "").trim();
    if (!titleEn && !titleAr) return fail("Enter a title in at least one language.");

    const id = await createPost({
      slug: slugify(titleEn || titleAr),
      titleEn: titleEn || titleAr,
      titleAr: titleAr || titleEn,
      userId: user.id,
    });

    await recordAudit({
      actorId: user.id,
      action: "post.created",
      entityType: "post",
      entityId: id,
      summary: `Created article "${titleEn || titleAr}"`,
    });
    return ok(id);
  });

  if (result.ok) redirect(`/dashboard/posts/${result.data}`);
  return result as ActionResult<never>;
}

export async function savePostAction(input: unknown): Promise<ActionResult<{ savedAt: string }>> {
  return runAction("post.save", async () => {
    const parsed = saveSchema.safeParse(input);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) fieldErrors[issue.path.join(".")] ??= issue.message;
      return fail("Please correct the highlighted fields.", fieldErrors);
    }

    const existing = await getPostForEditor(parsed.data.id);
    if (!existing) return fail("That article no longer exists.");

    const user = await requirePermission("update", "post", { ownerId: existing.post.authorId });

    // The editor produces HTML. Sanitise on the way IN as well as on the way
    // out, so a compromised editor session cannot store a script tag.
    const data = {
      ...parsed.data,
      translations: {
        en: {
          ...parsed.data.translations.en,
          body: sanitizeRichText(parsed.data.translations.en.body),
        },
        ar: {
          ...parsed.data.translations.ar,
          body: sanitizeRichText(parsed.data.translations.ar.body),
        },
      },
    };

    // Changing a published article's slug breaks every existing link, so a
    // redirect is created automatically from the old path to the new one.
    if (existing.post.status === "published" && existing.post.slug !== data.slug) {
      await createRedirectForSlugChange("blog", existing.post.slug, data.slug, user.id);
    }

    await savePost(parsed.data.id, data, user.id);
    if (existing.post.status === "published") revalidatePosts(data.slug);

    return ok({ savedAt: new Date().toISOString() });
  });
}

const statusSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["submit", "publish", "unpublish", "schedule", "archive"]),
  scheduledFor: z.string().datetime().optional(),
});

export async function changePostStatusAction(input: unknown): Promise<ActionResult<string>> {
  return runAction("post.status", async () => {
    const parsed = statusSchema.safeParse(input);
    if (!parsed.success) return fail("Unsupported status change.");
    const { id, action } = parsed.data;

    const existing = await getPostForEditor(id);
    if (!existing) return fail("That article no longer exists.");

    const capability = action === "submit" ? "update" : "publish";
    const user = await requirePermission(capability, "post", { ownerId: existing.post.authorId });

    await snapshotPost(id, user.id, `Before ${action}`);

    switch (action) {
      case "submit":
        await setPostStatus(id, { status: "in_review" }, user.id);
        break;
      case "publish":
        await setPostStatus(id, { status: "published", publishedAt: new Date(), scheduledFor: null }, user.id);
        break;
      case "unpublish":
        await setPostStatus(id, { status: "draft", publishedAt: null }, user.id);
        break;
      case "schedule": {
        if (!parsed.data.scheduledFor) return fail("Choose a date and time to publish.");
        const when = new Date(parsed.data.scheduledFor);
        if (when.getTime() <= Date.now()) return fail("Choose a time in the future.");
        await setPostStatus(id, { status: "scheduled", scheduledFor: when }, user.id);
        break;
      }
      case "archive":
        await setPostStatus(id, { status: "archived", publishedAt: null }, user.id);
        break;
    }

    await recordAudit({
      actorId: user.id,
      action: `post.${action}`,
      entityType: "post",
      entityId: id,
      summary: `${action} article "${existing.post.slug}"`,
    });

    revalidatePosts(existing.post.slug);
    return ok(action);
  });
}

export async function trashPostAction(id: string): Promise<ActionResult<void>> {
  return runAction("post.trash", async () => {
    const existing = await getPostForEditor(id);
    if (!existing) return fail("That article no longer exists.");
    const user = await requirePermission("delete", "post", { ownerId: existing.post.authorId });
    await trashPost(id, user.id);
    await recordAudit({
      actorId: user.id,
      action: "post.trashed",
      entityType: "post",
      entityId: id,
      summary: `Moved article "${existing.post.slug}" to trash`,
    });
    revalidatePosts(existing.post.slug);
    return ok(undefined);
  });
}

export async function restorePostAction(id: string): Promise<ActionResult<void>> {
  return runAction("post.restore", async () => {
    const user = await requirePermission("update", "post", { ownerId: null });
    await restorePost(id, user.id);
    await recordAudit({
      actorId: user.id,
      action: "post.restored",
      entityType: "post",
      entityId: id,
      summary: "Restored article from trash",
    });
    revalidatePosts();
    return ok(undefined);
  });
}

export async function purgePostAction(id: string): Promise<ActionResult<void>> {
  return runAction("post.purge", async () => {
    const user = await requirePermission("delete", "post", { ownerId: null });
    const existing = await getPostForEditor(id);
    await purgePost(id);
    await recordAudit({
      actorId: user.id,
      action: "post.purged",
      entityType: "post",
      entityId: id,
      summary: `Permanently deleted article "${existing?.post.slug ?? id}"`,
    });
    revalidatePosts();
    return ok(undefined);
  });
}

export async function duplicatePostAction(id: string): Promise<ActionResult<never>> {
  const result = await runAction("post.duplicate", async () => {
    const user = await requirePermission("create", "post");
    const newId = await duplicatePost(id, user.id);
    if (!newId) return fail("That article no longer exists.");
    await recordAudit({
      actorId: user.id,
      action: "post.duplicated",
      entityType: "post",
      entityId: newId,
      summary: `Duplicated article ${id}`,
    });
    return ok(newId);
  });

  if (result.ok) redirect(`/dashboard/posts/${result.data}`);
  return result as ActionResult<never>;
}
