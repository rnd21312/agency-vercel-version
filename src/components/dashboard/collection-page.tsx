import { requirePermissionPage } from "@/lib/auth/dal";
import { can } from "@/lib/auth/permissions";
import {
  COLLECTIONS,
  collectionOptions,
  listCollection,
  type CollectionKind,
} from "@/services/admin/structured.service";
import { PageHeading } from "@/components/dashboard/ui";
import { CollectionEditor } from "@/components/dashboard/collection-editor";

/**
 * Server shell for a structured collection.
 *
 * Each of the five routes is a two-line file that renders this with its kind,
 * so permissions, loading and field wiring stay in one place.
 */
export async function CollectionPage({ kind }: { kind: CollectionKind }) {
  const definition = COLLECTIONS[kind];
  const user = await requirePermissionPage("read", definition.resource);

  const [items, options] = await Promise.all([listCollection(kind), collectionOptions()]);

  return (
    <>
      <PageHeading eyebrow="Studio" title={definition.title} />
      <p className="mb-5 text-sm text-muted">{definition.description}</p>

      <CollectionEditor
        kind={kind}
        singular={definition.singular}
        base={definition.base}
        translated={definition.translated}
        options={options}
        canCreate={can(user, "create", definition.resource)}
        canUpdate={can(user, "update", definition.resource)}
        canDelete={can(user, "delete", definition.resource)}
        items={items.map((item) => ({
          id: item.id,
          active: item.active,
          sort: item.sort,
          base: Object.fromEntries(
            definition.base.map((field) => [
              field.key,
              item.base[field.key] == null ? "" : String(item.base[field.key]),
            ]),
          ),
          translations: {
            en: Object.fromEntries(
              definition.translated.map((f) => [f.key, String(item.translations.en[f.key] ?? "")]),
            ),
            ar: Object.fromEntries(
              definition.translated.map((f) => [f.key, String(item.translations.ar[f.key] ?? "")]),
            ),
          },
        }))}
      />
    </>
  );
}
