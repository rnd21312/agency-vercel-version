"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ActionButton, EmptyState } from "@/components/dashboard/ui";
import {
  deleteCollectionItemAction,
  reorderCollectionAction,
  saveCollectionItemAction,
} from "@/actions/structured.action";

/**
 * Editor for the structured collections.
 *
 * One component drives all five because they share one shape; the field list
 * comes from the server-side registry, so a field added there appears here
 * without a second edit.
 *
 * Ordering is done with real buttons rather than drag alone, so the order can
 * be changed from the keyboard, and each move is announced.
 */

type FieldSpec = {
  key: string;
  label: string;
  kind: "text" | "textarea" | "url" | "email" | "media" | "reference";
  referenceTo?: "client" | "project";
  required?: boolean;
};

export type CollectionItem = {
  id: string;
  active: boolean;
  sort: number;
  base: Record<string, string | null>;
  translations: { en: Record<string, string>; ar: Record<string, string> };
};

type Draft = Omit<CollectionItem, "id"> & { id?: string };

export function CollectionEditor({
  kind,
  singular,
  base,
  translated,
  items,
  options,
  canCreate,
  canUpdate,
  canDelete,
}: {
  kind: string;
  singular: string;
  base: FieldSpec[];
  translated: FieldSpec[];
  items: CollectionItem[];
  options: {
    clients: { id: string; name: string }[];
    media: { id: string; url: string; altEn: string | null; kind: string }[];
  };
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Draft | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [, startTransition] = useTransition();

  function blank(): Draft {
    return {
      active: true,
      sort: items.length,
      base: Object.fromEntries(base.map((f) => [f.key, ""])),
      translations: {
        en: Object.fromEntries(translated.map((f) => [f.key, ""])),
        ar: Object.fromEntries(translated.map((f) => [f.key, ""])),
      },
    };
  }

  async function move(index: number, delta: number) {
    const to = index + delta;
    if (to < 0 || to >= items.length) return;
    const ids = items.map((i) => i.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(to, 0, moved);
    const result = await reorderCollectionAction(kind, ids);
    if (result.ok) {
      setAnnouncement(`Moved to position ${to + 1} of ${ids.length}`);
      startTransition(() => router.refresh());
    } else {
      toast.error(result.error);
    }
  }

  function label(item: CollectionItem): string {
    const first = translated[0]?.key ?? base.find((f) => f.kind === "text")?.key;
    if (!first) return item.id;
    return (
      (item.translations.en[first] as string) ||
      (item.base[first] as string) ||
      `Untitled ${singular}`
    );
  }

  return (
    <div className="space-y-4">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {canCreate ? (
        <Button type="button" variant="signal" size="sm" onClick={() => setEditing(blank())}>
          <Plus className="size-4" aria-hidden />
          New {singular}
        </Button>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          title={`No ${singular}s yet`}
          description={`Add the first ${singular} to have it appear on the public site.`}
        />
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{label(item)}</span>
                <span className="block text-xs text-muted">
                  {item.active ? "Visible" : "Hidden"} · position {index + 1}
                  {!item.translations.ar[translated[0]?.key ?? ""] && translated.length > 0
                    ? " · missing Arabic"
                    : ""}
                </span>
              </span>
              <span className="flex items-center gap-1">
                {canUpdate ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${label(item)} up`}
                      disabled={index === 0}
                      onClick={() => void move(index, -1)}
                    >
                      <ChevronUp className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Move ${label(item)} down`}
                      disabled={index === items.length - 1}
                      onClick={() => void move(index, 1)}
                    >
                      <ChevronDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setEditing({
                          id: item.id,
                          active: item.active,
                          sort: item.sort,
                          base: { ...item.base },
                          translations: {
                            en: { ...item.translations.en },
                            ar: { ...item.translations.ar },
                          },
                        })
                      }
                    >
                      Edit
                    </Button>
                  </>
                ) : null}
                {canDelete ? (
                  <ActionButton
                    action={deleteCollectionItemAction.bind(null, kind, item.id)}
                    successMessage={`${singular} deleted`}
                    confirm={{
                      title: `Delete this ${singular}?`,
                      description: `"${label(item)}" will be removed from the public site. This cannot be undone.`,
                      confirmLabel: "Delete",
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Delete
                  </ActionButton>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}

      {editing ? (
        <ItemForm
          kind={kind}
          singular={singular}
          base={base}
          translated={translated}
          draft={editing}
          options={options}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            startTransition(() => router.refresh());
          }}
        />
      ) : null}
    </div>
  );
}

function ItemForm({
  kind,
  singular,
  base,
  translated,
  draft,
  options,
  onCancel,
  onSaved,
}: {
  kind: string;
  singular: string;
  base: FieldSpec[];
  translated: FieldSpec[];
  draft: Draft;
  options: {
    clients: { id: string; name: string }[];
    media: { id: string; url: string; altEn: string | null; kind: string }[];
  };
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [value, setValue] = useState(draft);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    try {
      const result = await saveCollectionItemAction({ kind, ...value });
      if (result.ok) {
        toast.success(`${singular} saved`);
        onSaved();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    } finally {
      setSaving(false);
    }
  }

  function baseField(field: FieldSpec) {
    const current = value.base[field.key] ?? "";
    const set = (next: string) =>
      setValue((v) => ({ ...v, base: { ...v.base, [field.key]: next } }));

    if (field.kind === "media" || field.kind === "reference") {
      const choices =
        field.kind === "media"
          ? options.media.map((m) => ({
              id: m.id,
              name: m.altEn || m.url.split("/").pop() || m.id,
            }))
          : options.clients;
      return (
        <select
          value={current}
          onChange={(event) => set(event.target.value)}
          className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
        >
          <option value="">None</option>
          {choices.map((choice) => (
            <option key={choice.id} value={choice.id}>
              {choice.name}
            </option>
          ))}
        </select>
      );
    }
    if (field.kind === "textarea") {
      return <Textarea rows={3} value={current} onChange={(e) => set(e.target.value)} />;
    }
    return (
      <Input
        dir="ltr"
        type={field.kind === "email" ? "email" : field.kind === "url" ? "url" : "text"}
        value={current}
        onChange={(e) => set(e.target.value)}
        aria-invalid={Boolean(errors[`base.${field.key}`])}
      />
    );
  }

  return (
    <section className="rounded-lg border border-accent bg-surface p-4">
      <h2 className="text-sm font-semibold">
        {value.id ? `Edit ${singular}` : `New ${singular}`}
      </h2>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="mt-4 space-y-4"
      >
        {base.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {base.map((field) => (
              <label key={field.key} className="block">
                <span className="text-xs uppercase tracking-[.14em] text-muted">
                  {field.label}
                  {field.required ? " *" : ""}
                </span>
                {baseField(field)}
                {errors[`base.${field.key}`] ? (
                  <span className="mt-1 block text-xs text-danger">
                    {errors[`base.${field.key}`]}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
        ) : null}

        {translated.map((field) => (
          <div key={field.key} className="grid gap-3 md:grid-cols-2">
            {(["en", "ar"] as const).map((locale) => (
              <label key={locale} className="block">
                <span className="text-xs uppercase tracking-[.14em] text-muted">
                  {field.label} ({locale.toUpperCase()})
                  {field.required && locale === "en" ? " *" : ""}
                </span>
                {field.kind === "textarea" ? (
                  <Textarea
                    rows={3}
                    dir={locale === "ar" ? "rtl" : "ltr"}
                    value={value.translations[locale][field.key] ?? ""}
                    onChange={(event) =>
                      setValue((v) => ({
                        ...v,
                        translations: {
                          ...v.translations,
                          [locale]: { ...v.translations[locale], [field.key]: event.target.value },
                        },
                      }))
                    }
                  />
                ) : (
                  <Input
                    dir={locale === "ar" ? "rtl" : "ltr"}
                    value={value.translations[locale][field.key] ?? ""}
                    aria-invalid={Boolean(errors[`${locale}.${field.key}`])}
                    onChange={(event) =>
                      setValue((v) => ({
                        ...v,
                        translations: {
                          ...v.translations,
                          [locale]: { ...v.translations[locale], [field.key]: event.target.value },
                        },
                      }))
                    }
                  />
                )}
                {errors[`${locale}.${field.key}`] ? (
                  <span className="mt-1 block text-xs text-danger">
                    {errors[`${locale}.${field.key}`]}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
        ))}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={value.active}
            onChange={(event) => setValue((v) => ({ ...v, active: event.target.checked }))}
            className="size-4 accent-[var(--accent)]"
          />
          Show on the public site
        </label>

        <div className={cn("flex gap-2 pt-1")}>
          <Button type="submit" variant="signal" size="sm" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
            Save
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </section>
  );
}
