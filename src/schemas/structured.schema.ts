import { z } from "zod";

import { COLLECTIONS, type CollectionKind } from "@/services/admin/structured.service";

/**
 * The structured collections share one editor, so they share one contract.
 *
 * `kind` is built from the collection registry rather than a hand-written list,
 * so adding a collection cannot leave a schema that silently rejects it.
 */
export const COLLECTION_KINDS = Object.keys(COLLECTIONS) as CollectionKind[];

/** Narrows an untrusted string from a form or URL to a known collection. */
export function isCollectionKind(value: string): value is CollectionKind {
  return COLLECTION_KINDS.includes(value as CollectionKind);
}

/** Drag-and-drop reordering sends nothing but the new order of ids. */
export const reorderIdsSchema = z.array(z.string().uuid());

export const saveCollectionItemSchema = z.object({
  kind: z.enum(COLLECTION_KINDS as [CollectionKind, ...CollectionKind[]]),
  id: z.string().uuid().optional(),
  active: z.boolean(),
  sort: z.number().int().min(0),
  base: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
  translations: z.object({
    en: z.record(z.string(), z.string()),
    ar: z.record(z.string(), z.string()),
  }),
});
