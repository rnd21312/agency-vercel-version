"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requirePermission } from "@/lib/auth/dal";
import { recordAudit } from "@/lib/audit";
import { revalidateSiteContent } from "@/lib/cache";
import { fail, ok, runAction, type ActionResult } from "@/lib/actions/result";
import {
  COLLECTIONS,
  deleteCollectionItem,
  reorderCollection,
  saveCollectionItem,
  type CollectionKind,
} from "@/lib/repos/admin/structured";

/** Mutations for the structured collections (services, team, clients, …). */

const KINDS = Object.keys(COLLECTIONS) as CollectionKind[];

const saveSchema = z.object({
  kind: z.enum(KINDS as [CollectionKind, ...CollectionKind[]]),
  id: z.string().uuid().optional(),
  active: z.boolean(),
  sort: z.number().int().min(0),
  base: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  translations: z.object({
    en: z.record(z.string(), z.string()),
    ar: z.record(z.string(), z.string()),
  }),
});

export async function saveCollectionItemAction(input: unknown): Promise<ActionResult<string>> {
  return runAction("collection.save", async () => {
    const parsed = saveSchema.safeParse(input);
    if (!parsed.success) return fail("Those values could not be saved.");

    const definition = COLLECTIONS[parsed.data.kind];
    const user = await requirePermission(
      parsed.data.id ? "update" : "create",
      definition.resource,
    );

    // Required fields are declared once in the registry and enforced here, so
    // the check cannot drift from what the form renders.
    const fieldErrors: Record<string, string> = {};
    for (const field of definition.base) {
      if (field.required && !String(parsed.data.base[field.key] ?? "").trim()) {
        fieldErrors[`base.${field.key}`] = "Required";
      }
    }
    for (const field of definition.translated) {
      if (field.required && !parsed.data.translations.en[field.key]?.trim()) {
        fieldErrors[`en.${field.key}`] = "Required in English";
      }
    }
    if (Object.keys(fieldErrors).length > 0) {
      return fail("Please complete the highlighted fields.", fieldErrors);
    }

    const id = await saveCollectionItem(parsed.data.kind, parsed.data);
    await recordAudit({
      actorId: user.id,
      action: `${parsed.data.kind}.saved`,
      entityType: parsed.data.kind,
      entityId: id,
      summary: `Saved ${definition.singular}`,
    });

    revalidateSiteContent(definition.cacheTag);
    revalidatePath(`/dashboard/${definition.path}`);
    return ok(id);
  });
}

export async function deleteCollectionItemAction(
  kind: string,
  id: string,
): Promise<ActionResult<void>> {
  return runAction("collection.delete", async () => {
    if (!KINDS.includes(kind as CollectionKind)) return fail("Unknown collection.");
    const definition = COLLECTIONS[kind as CollectionKind];
    const user = await requirePermission("delete", definition.resource);

    await deleteCollectionItem(kind as CollectionKind, id);
    await recordAudit({
      actorId: user.id,
      action: `${kind}.deleted`,
      entityType: kind,
      entityId: id,
      summary: `Deleted ${definition.singular}`,
    });

    revalidateSiteContent(definition.cacheTag);
    revalidatePath(`/dashboard/${definition.path}`);
    return ok(undefined);
  });
}

export async function reorderCollectionAction(
  kind: string,
  ids: string[],
): Promise<ActionResult<void>> {
  return runAction("collection.reorder", async () => {
    if (!KINDS.includes(kind as CollectionKind)) return fail("Unknown collection.");
    const definition = COLLECTIONS[kind as CollectionKind];
    await requirePermission("update", definition.resource);

    const parsed = z.array(z.string().uuid()).safeParse(ids);
    if (!parsed.success) return fail("That order could not be saved.");

    await reorderCollection(kind as CollectionKind, parsed.data);
    revalidateSiteContent(definition.cacheTag);
    revalidatePath(`/dashboard/${definition.path}`);
    return ok(undefined);
  });
}
