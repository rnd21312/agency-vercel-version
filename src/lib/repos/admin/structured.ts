import "server-only";

import { asc, eq } from "drizzle-orm";

import { db } from "@/db";
import {
  clients,
  faqTranslations,
  faqs,
  mediaAssets,
  serviceTranslations,
  services,
  teamMemberTranslations,
  teamMembers,
  testimonialTranslations,
  testimonials,
} from "@/db/schema";
import { slugify, uniqueSlug } from "@/lib/slug";
import type { Resource } from "@/lib/auth/permissions";
import type { CacheTag } from "@/lib/cache";

/**
 * Structured content: services, team, clients, testimonials and FAQs.
 *
 * These five share one shape - a small base row plus one translation row per
 * locale, ordered by `sort` and toggled by `active`. Rather than five near
 * identical modules, the shape is described once as a registry and driven by
 * data, so a new collection is a table entry and not a new CRUD stack.
 *
 * These collections have no draft/publish workflow: they are supporting
 * content, and `active` is the whole lifecycle. Anything that needs review
 * before it goes live belongs in projects or posts.
 */

export type FieldSpec = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "url" | "email" | "media" | "reference";
  /** Reference options are supplied by `collectionOptions`. */
  referenceTo?: "client" | "project";
  required?: boolean;
};

export type CollectionKind = "service" | "team" | "client" | "testimonial" | "faq";

type Definition = {
  kind: CollectionKind;
  resource: Resource;
  cacheTag: CacheTag;
  path: string;
  title: string;
  singular: string;
  description: string;
  /** Non-translated columns, edited once. */
  base: FieldSpec[];
  /** Columns that exist once per locale. */
  translated: FieldSpec[];
  /** Column used to build a stable slug, when the collection has one. */
  slugFrom?: string;
};

export const COLLECTIONS: Record<CollectionKind, Definition> = {
  service: {
    kind: "service",
    resource: "service",
    cacheTag: "services",
    path: "services",
    title: "Services",
    singular: "service",
    description: "What the studio offers. Order here is the order on the services page.",
    base: [
      { key: "icon", label: "Icon name", kind: "text" },
      { key: "coverMediaId", label: "Cover image", kind: "media" },
    ],
    translated: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "summary", label: "Summary", kind: "textarea" },
      { key: "body", label: "Description", kind: "textarea" },
    ],
    slugFrom: "name",
  },
  team: {
    kind: "team",
    resource: "team",
    cacheTag: "team",
    path: "team",
    title: "Team",
    singular: "team member",
    description: "People shown on the studio page.",
    base: [
      { key: "email", label: "Email", kind: "email" },
      { key: "photoMediaId", label: "Photo", kind: "media" },
    ],
    translated: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "role", label: "Role", kind: "text" },
      { key: "bio", label: "Biography", kind: "textarea" },
    ],
    slugFrom: "name",
  },
  client: {
    kind: "client",
    resource: "client",
    cacheTag: "clients",
    path: "clients",
    title: "Clients",
    singular: "client",
    description:
      "Organisations the studio has worked with. Only add a client you actually worked with.",
    base: [
      { key: "name", label: "Name", kind: "text", required: true },
      { key: "website", label: "Website", kind: "url" },
      { key: "logoMediaId", label: "Logo", kind: "media" },
    ],
    translated: [],
    slugFrom: "name",
  },
  testimonial: {
    kind: "testimonial",
    resource: "testimonial",
    cacheTag: "testimonials",
    path: "testimonials",
    title: "Testimonials",
    singular: "testimonial",
    description:
      "Only publish a quote a named person actually gave you, with their permission.",
    base: [
      { key: "clientId", label: "Client", kind: "reference", referenceTo: "client" },
      { key: "portraitMediaId", label: "Portrait", kind: "media" },
    ],
    translated: [
      { key: "quote", label: "Quote", kind: "textarea", required: true },
      { key: "authorName", label: "Author", kind: "text", required: true },
      { key: "authorTitle", label: "Author title", kind: "text" },
    ],
  },
  faq: {
    kind: "faq",
    resource: "faq",
    cacheTag: "faqs",
    path: "faqs",
    title: "FAQs",
    singular: "question",
    description: "Answers shown on the contact and services pages.",
    base: [{ key: "topic", label: "Topic", kind: "text" }],
    translated: [
      { key: "question", label: "Question", kind: "text", required: true },
      { key: "answer", label: "Answer", kind: "textarea", required: true },
    ],
  },
};

/* Table wiring kept separate from the display definition above. */
const TABLES = {
  service: { base: services, tr: serviceTranslations, fk: "serviceId" },
  team: { base: teamMembers, tr: teamMemberTranslations, fk: "teamMemberId" },
  client: { base: clients, tr: null, fk: null },
  testimonial: { base: testimonials, tr: testimonialTranslations, fk: "testimonialId" },
  faq: { base: faqs, tr: faqTranslations, fk: "faqId" },
} as const;

export type CollectionRow = {
  id: string;
  active: boolean;
  sort: number;
  base: Record<string, unknown>;
  translations: { en: Record<string, unknown>; ar: Record<string, unknown> };
};

export async function listCollection(kind: CollectionKind): Promise<CollectionRow[]> {
  const table = TABLES[kind];
  const rows = (await db
    .select()
    .from(table.base)
    .orderBy(asc(table.base.sort))) as unknown as Record<string, unknown>[];

  const translations = table.tr
    ? ((await db.select().from(table.tr)) as unknown as Record<string, unknown>[])
    : [];

  const fk = table.fk;
  return rows.map((row) => {
    const mine = fk ? translations.filter((t) => t[fk] === row.id) : [];
    return {
      id: row.id as string,
      active: row.active as boolean,
      sort: row.sort as number,
      base: row,
      translations: {
        en: mine.find((t) => t.locale === "en") ?? {},
        ar: mine.find((t) => t.locale === "ar") ?? {},
      },
    };
  });
}

/** Reference-field choices, loaded once per page rather than per row. */
export async function collectionOptions() {
  const [clientRows, mediaRows] = await Promise.all([
    db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(asc(clients.name)),
    db
      .select({ id: mediaAssets.id, url: mediaAssets.url, altEn: mediaAssets.altEn, kind: mediaAssets.kind })
      .from(mediaAssets)
      .orderBy(asc(mediaAssets.createdAt))
      .limit(200),
  ]);
  return { clients: clientRows, media: mediaRows };
}

type SaveInput = {
  id?: string;
  active: boolean;
  sort: number;
  base: Record<string, unknown>;
  translations: { en: Record<string, string>; ar: Record<string, string> };
};

export async function saveCollectionItem(
  kind: CollectionKind,
  input: SaveInput,
): Promise<string> {
  const definition = COLLECTIONS[kind];
  const table = TABLES[kind];

  return db.transaction(async (tx) => {
    // Only the columns this collection declares are ever written, so an extra
    // key in the request body cannot reach the database.
    const allowed = new Set(definition.base.map((f) => f.key));
    const values: Record<string, unknown> = { active: input.active, sort: input.sort };
    for (const [key, value] of Object.entries(input.base)) {
      if (allowed.has(key)) values[key] = value === "" ? null : value;
    }

    let id = input.id;

    if (definition.slugFrom && !id) {
      const source =
        (input.translations.en[definition.slugFrom] as string) ||
        (input.base[definition.slugFrom] as string) ||
        definition.singular;
      const existing = (await tx.select().from(table.base)) as unknown as { slug?: string }[];
      values.slug = uniqueSlug(
        slugify(source),
        existing.map((r) => r.slug ?? "").filter(Boolean),
      );
    }

    if (id) {
      values.updatedAt = new Date();
      await tx.update(table.base).set(values).where(eq(table.base.id, id));
    } else {
      const [created] = (await tx
        .insert(table.base)
        .values(values as never)
        .returning()) as unknown as { id: string }[];
      id = created.id;
    }

    if (table.tr && table.fk) {
      const fk = table.fk;
      for (const locale of ["en", "ar"] as const) {
        const row: Record<string, unknown> = { [fk]: id, locale };
        for (const field of definition.translated) {
          row[field.key] = input.translations[locale][field.key] ?? "";
        }
        await tx
          .insert(table.tr)
          .values(row as never)
          .onConflictDoUpdate({
            target: [table.tr[fk as keyof typeof table.tr], table.tr.locale] as never,
            set: Object.fromEntries(
              definition.translated.map((f) => [f.key, row[f.key]]),
            ) as never,
          });
      }
    }

    return id as string;
  });
}

export async function deleteCollectionItem(kind: CollectionKind, id: string): Promise<void> {
  const table = TABLES[kind];
  await db.delete(table.base).where(eq(table.base.id, id));
}

export async function reorderCollection(kind: CollectionKind, ids: string[]): Promise<void> {
  const table = TABLES[kind];
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx.update(table.base).set({ sort: index }).where(eq(table.base.id, id));
    }
  });
}
