import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  COLLECTIONS,
  deleteCollectionItem,
  listCollection,
  reorderCollection,
  saveCollectionItem,
} from "@/services/admin/structured.service";
import { db } from "@/db";
import { services } from "@/db/schema";

import { migrateTestDatabase, truncateAll } from "../helpers/db";

beforeAll(migrateTestDatabase);
beforeEach(truncateAll);

describe("structured collections", () => {
  it("creates a row with both translations and a derived slug", async () => {
    const id = await saveCollectionItem("service", {
      active: true,
      sort: 0,
      base: { icon: "compass", coverMediaId: "" },
      translations: {
        en: { name: "Brand strategy", summary: "Positioning", body: "" },
        ar: { name: "استراتيجية العلامة", summary: "التموضع", body: "" },
      },
    });

    const rows = await listCollection("service");
    expect(rows).toHaveLength(1);
    expect(rows[0].id).toBe(id);
    expect(rows[0].translations.en.name).toBe("Brand strategy");
    expect(rows[0].translations.ar.name).toBe("استراتيجية العلامة");

    const [row] = await db.select().from(services);
    expect(row.slug).toBe("brand-strategy");
    // An empty reference field must become NULL, not the empty string, or the
    // foreign key would be violated.
    expect(row.coverMediaId).toBeNull();
  });

  it("updates in place rather than inserting a duplicate translation", async () => {
    const id = await saveCollectionItem("faq", {
      active: true,
      sort: 0,
      base: { topic: "general" },
      translations: {
        en: { question: "How long?", answer: "Six weeks." },
        ar: { question: "كم المدة؟", answer: "ستة أسابيع." },
      },
    });

    await saveCollectionItem("faq", {
      id,
      active: false,
      sort: 0,
      base: { topic: "process" },
      translations: {
        en: { question: "How long?", answer: "Eight weeks." },
        ar: { question: "كم المدة؟", answer: "ثمانية أسابيع." },
      },
    });

    const rows = await listCollection("faq");
    expect(rows).toHaveLength(1);
    expect(rows[0].active).toBe(false);
    expect(rows[0].base.topic).toBe("process");
    expect(rows[0].translations.en.answer).toBe("Eight weeks.");
  });

  it("ignores keys the collection does not declare", async () => {
    const id = await saveCollectionItem("faq", {
      active: true,
      sort: 0,
      // `active` is handled explicitly; a stray column name must not be written.
      base: { topic: "general", sneaky: "value" },
      translations: {
        en: { question: "Q", answer: "A" },
        ar: { question: "س", answer: "ج" },
      },
    });
    const rows = await listCollection("faq");
    expect(rows[0].id).toBe(id);
    expect(rows[0].base).not.toHaveProperty("sneaky");
  });

  it("reorders by the given id sequence", async () => {
    const ids: string[] = [];
    for (const label of ["one", "two", "three"]) {
      ids.push(
        await saveCollectionItem("faq", {
          active: true,
          sort: ids.length,
          base: { topic: "general" },
          translations: {
            en: { question: label, answer: label },
            ar: { question: label, answer: label },
          },
        }),
      );
    }

    await reorderCollection("faq", [ids[2], ids[0], ids[1]]);
    const rows = await listCollection("faq");
    expect(rows.map((r) => r.id)).toEqual([ids[2], ids[0], ids[1]]);
  });

  it("deletes an item and its translations", async () => {
    const id = await saveCollectionItem("team", {
      active: true,
      sort: 0,
      base: { email: "", photoMediaId: "" },
      translations: {
        en: { name: "Sara", role: "Director", bio: "" },
        ar: { name: "سارة", role: "مديرة", bio: "" },
      },
    });
    await deleteCollectionItem("team", id);
    expect(await listCollection("team")).toHaveLength(0);
  });

  it("declares a cache tag and resource for every collection", () => {
    for (const definition of Object.values(COLLECTIONS)) {
      expect(definition.cacheTag).toBeTruthy();
      expect(definition.resource).toBeTruthy();
      expect(definition.path).toBeTruthy();
    }
  });
});
