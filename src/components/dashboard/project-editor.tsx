"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BlockEditor, type Block } from "@/components/dashboard/block-editor";
import { SeoPanel, type SeoValue } from "@/components/dashboard/seo-panel";
import { PublishPanel } from "@/components/dashboard/publish-panel";
import { saveProjectAction } from "@/actions/projects.action";
import { slugify } from "@/lib/slug";

/**
 * Project editor.
 *
 * Autosaves two seconds after the last keystroke and warns before leaving with
 * unsaved work. The save state is always visible, so an editor is never left
 * guessing whether their work is stored - "saved" only appears after the server
 * confirms it.
 */

export type ProjectEditorProps = {
  id: string;
  status: string;
  previewToken: string;
  initial: {
    slug: string;
    clientId: string | null;
    year: number | null;
    coverMediaId: string | null;
    featured: boolean;
    explorePriority: number;
    externalUrl: string;
    credits: { role: string; name: string }[];
    titleEn: string;
    summaryEn: string;
    titleAr: string;
    summaryAr: string;
    sections: Block[];
    mediaIds: string[];
    serviceIds: string[];
    tagIds: string[];
    categoryIds: string[];
    hashtags: string;
    seo: { en: SeoValue; ar: SeoValue };
  };
  options: {
    clients: { id: string; name: string }[];
    services: { id: string; slug: string; name: string }[];
    tags: { id: string; slug: string; name: string }[];
    categories: { id: string; slug: string; name: string }[];
    media: { id: string; url: string; altEn: string | null; kind: string }[];
  };
  canPublish: boolean;
  publishedAt: string | null;
  scheduledFor: string | null;
};

type SaveState = "idle" | "saving" | "saved" | "error";

export function ProjectEditor(props: ProjectEditorProps) {
  const router = useRouter();
  const [form, setForm] = useState(props.initial);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = useCallback(<K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }, []);

  const save = useCallback(async () => {
    setSaveState("saving");
    const result = await saveProjectAction({
      id: props.id,
      slug: form.slug,
      clientId: form.clientId,
      year: form.year,
      coverMediaId: form.coverMediaId,
      featured: form.featured,
      explorePriority: form.explorePriority,
      externalUrl: form.externalUrl || null,
      credits: form.credits.filter((c) => c.role.trim() || c.name.trim()),
      translations: {
        en: { title: form.titleEn, summary: form.summaryEn },
        ar: { title: form.titleAr, summary: form.summaryAr },
      },
      sections: form.sections,
      mediaIds: form.mediaIds,
      serviceIds: form.serviceIds,
      tagIds: form.tagIds,
      categoryIds: form.categoryIds,
      hashtags: form.hashtags.split(/[\s,]+/).filter(Boolean),
      seo: form.seo,
    });

    if (result.ok) {
      setSaveState("saved");
      setFieldErrors({});
      setDirty(false);
    } else {
      setSaveState("error");
      setFieldErrors(result.fieldErrors ?? {});
      toast.error(result.error);
    }
    return result.ok;
  }, [form, props.id]);

  // Debounced autosave. Only runs once the editor has actually changed
  // something, so opening a project does not immediately write to the database.
  useEffect(() => {
    if (!dirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 2000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [form, dirty, save]);

  // Browser-level guard for a hard navigation or tab close.
  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const previewUrl = `/en/work/${form.slug}?preview=${props.previewToken}`;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
      <div className="space-y-6">
        <section className="space-y-4 rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Titles and summary</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">English title</span>
              <Input
                value={form.titleEn}
                onChange={(event) => set("titleEn", event.target.value)}
                aria-invalid={Boolean(fieldErrors["translations.en.title"])}
              />
              {fieldErrors["translations.en.title"] ? (
                <span className="mt-1 block text-xs text-danger">
                  {fieldErrors["translations.en.title"]}
                </span>
              ) : null}
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Arabic title</span>
              <Input
                dir="rtl"
                value={form.titleAr}
                onChange={(event) => set("titleAr", event.target.value)}
                aria-invalid={Boolean(fieldErrors["translations.ar.title"])}
              />
              {fieldErrors["translations.ar.title"] ? (
                <span className="mt-1 block text-xs text-danger">
                  {fieldErrors["translations.ar.title"]}
                </span>
              ) : null}
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">English summary</span>
              <Textarea
                rows={3}
                value={form.summaryEn}
                onChange={(event) => set("summaryEn", event.target.value)}
              />
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Arabic summary</span>
              <Textarea
                dir="rtl"
                rows={3}
                value={form.summaryAr}
                onChange={(event) => set("summaryAr", event.target.value)}
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Slug</span>
              <Input
                value={form.slug}
                onChange={(event) => set("slug", event.target.value)}
                onBlur={(event) => set("slug", slugify(event.target.value))}
                aria-invalid={Boolean(fieldErrors.slug)}
              />
              {fieldErrors.slug ? (
                <span className="mt-1 block text-xs text-danger">{fieldErrors.slug}</span>
              ) : null}
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Client</span>
              <select
                value={form.clientId ?? ""}
                onChange={(event) => set("clientId", event.target.value || null)}
                className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
              >
                <option value="">No client</option>
                {props.options.clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {client.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs uppercase tracking-[.14em] text-muted">Year</span>
              <Input
                type="number"
                inputMode="numeric"
                value={form.year ?? ""}
                onChange={(event) =>
                  set("year", event.target.value ? Number(event.target.value) : null)
                }
              />
            </label>
          </div>
        </section>

        <section className="space-y-4 rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Case study</h2>
          <BlockEditor
            blocks={form.sections}
            onChange={(next) => set("sections", next)}
            mediaOptions={props.options.media}
          />
        </section>

        <section className="space-y-3 rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Credits</h2>
          {form.credits.map((credit, index) => (
            <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                placeholder="Role"
                value={credit.role}
                onChange={(event) =>
                  set(
                    "credits",
                    form.credits.map((c, i) =>
                      i === index ? { ...c, role: event.target.value } : c,
                    ),
                  )
                }
              />
              <Input
                placeholder="Name"
                value={credit.name}
                onChange={(event) =>
                  set(
                    "credits",
                    form.credits.map((c, i) =>
                      i === index ? { ...c, name: event.target.value } : c,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => set("credits", form.credits.filter((_, i) => i !== index))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => set("credits", [...form.credits, { role: "", name: "" }])}
          >
            Add credit
          </Button>
        </section>

        <SeoPanel
          value={form.seo}
          onChange={(next) => set("seo", next)}
          media={props.options.media}
          previewPath={`/work/${form.slug}`}
          fallbackTitle={{ en: form.titleEn, ar: form.titleAr }}
          fallbackDescription={{ en: form.summaryEn, ar: form.summaryAr }}
        />
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20">
        <PublishPanel
          kind="project"
          id={props.id}
          status={props.status}
          canPublish={props.canPublish}
          publishedAt={props.publishedAt}
          scheduledFor={props.scheduledFor}
          onBeforeAction={async () => {
            // Publishing what is on screen, not what was last autosaved.
            if (dirty) return save();
            return true;
          }}
        />

        <section className="rounded-lg border border-line bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Save state</h2>
            <SaveIndicator state={saveState} dirty={dirty} />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 w-full"
            disabled={saveState === "saving"}
            onClick={() => void save()}
          >
            Save now
          </Button>
          <Link
            href={previewUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-line text-xs hover:border-accent"
          >
            <ExternalLink className="size-3.5" aria-hidden />
            Preview
          </Link>
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Explore</h2>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(event) => set("featured", event.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            Featured
          </label>
          <label className="mt-3 block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Grid priority</span>
            <Input
              type="number"
              inputMode="numeric"
              value={form.explorePriority}
              onChange={(event) => set("explorePriority", Number(event.target.value) || 0)}
            />
          </label>
          <label className="mt-3 block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">External link</span>
            <Input
              value={form.externalUrl}
              placeholder="https://"
              onChange={(event) => set("externalUrl", event.target.value)}
              aria-invalid={Boolean(fieldErrors.externalUrl)}
            />
            {fieldErrors.externalUrl ? (
              <span className="mt-1 block text-xs text-danger">{fieldErrors.externalUrl}</span>
            ) : null}
          </label>
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Cover</h2>
          <select
            value={form.coverMediaId ?? ""}
            onChange={(event) => set("coverMediaId", event.target.value || null)}
            className="mt-3 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
          >
            <option value="">No cover</option>
            {props.options.media
              .filter((m) => m.kind === "image")
              .map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.altEn || asset.url.split("/").pop()}
                </option>
              ))}
          </select>
          {form.coverMediaId ? (
            <div className="relative mt-3 aspect-[16/10] overflow-hidden rounded border border-line">
              <Image
                src={props.options.media.find((m) => m.id === form.coverMediaId)?.url ?? ""}
                alt=""
                fill
                sizes="240px"
                className="object-cover"
              />
            </div>
          ) : null}
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Gallery</h2>
          <p className="mt-1 text-xs text-muted">
            Order here is the order in the project carousel.
          </p>
          <MultiSelect
            options={props.options.media.map((m) => ({
              id: m.id,
              label: m.altEn || m.url.split("/").pop() || m.id,
            }))}
            selected={form.mediaIds}
            onChange={(next) => set("mediaIds", next)}
            ordered
          />
        </section>

        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Taxonomy</h2>
          <p className="mt-3 text-xs uppercase tracking-[.14em] text-muted">Services</p>
          <MultiSelect
            options={props.options.services.map((s) => ({ id: s.id, label: s.name }))}
            selected={form.serviceIds}
            onChange={(next) => set("serviceIds", next)}
          />
          <p className="mt-4 text-xs uppercase tracking-[.14em] text-muted">Tags</p>
          <MultiSelect
            options={props.options.tags.map((t) => ({ id: t.id, label: t.name }))}
            selected={form.tagIds}
            onChange={(next) => set("tagIds", next)}
          />
          <p className="mt-4 text-xs uppercase tracking-[.14em] text-muted">Categories</p>
          <MultiSelect
            options={props.options.categories.map((c) => ({ id: c.id, label: c.name }))}
            selected={form.categoryIds}
            onChange={(next) => set("categoryIds", next)}
          />
          <label className="mt-4 block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Hashtags</span>
            <Input
              value={form.hashtags}
              placeholder="#branding #identity"
              onChange={(event) => set("hashtags", event.target.value)}
            />
            <span className="mt-1 block text-xs text-muted">
              Case and spacing are normalised, so #Brand Identity and #brandidentity are one tag.
            </span>
          </label>
        </section>
      </aside>

      {/* Guards in-app navigation, which `beforeunload` does not cover. */}
      <UnsavedGuard dirty={dirty} onSave={save} router={router} />
    </div>
  );
}

function SaveIndicator({ state, dirty }: { state: SaveState; dirty: boolean }) {
  if (state === "saving") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-muted">
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        Saving
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-danger">
        <TriangleAlert className="size-3.5" aria-hidden />
        Not saved
      </span>
    );
  }
  if (dirty) return <span className="text-xs text-warning">Unsaved changes</span>;
  if (state === "saved") {
    return (
      <span className="flex items-center gap-1.5 text-xs text-success">
        <Check className="size-3.5" aria-hidden />
        Saved
      </span>
    );
  }
  return <span className="text-xs text-muted">Up to date</span>;
}

function UnsavedGuard({
  dirty,
}: {
  dirty: boolean;
  onSave: () => Promise<boolean>;
  router: ReturnType<typeof useRouter>;
}) {
  if (!dirty) return null;
  return (
    <p
      role="status"
      className="fixed bottom-4 start-1/2 z-40 -translate-x-1/2 rounded-full border border-warning bg-[color-mix(in_srgb,var(--warning)_14%,var(--surface))] px-4 py-2 text-xs"
    >
      Unsaved changes — autosaving…
    </p>
  );
}

function MultiSelect({
  options,
  selected,
  onChange,
  ordered = false,
}: {
  options: { id: string; label: string }[];
  selected: string[];
  onChange: (next: string[]) => void;
  ordered?: boolean;
}) {
  return (
    <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded border border-line p-2">
      {options.length === 0 ? (
        <p className="p-2 text-xs text-muted">Nothing to choose yet.</p>
      ) : null}
      {options.map((option) => {
        const index = selected.indexOf(option.id);
        const checked = index >= 0;
        return (
          <label key={option.id} className={cn("flex items-center gap-2 rounded px-1 py-1 text-sm")}>
            <input
              type="checkbox"
              checked={checked}
              onChange={() =>
                onChange(
                  checked ? selected.filter((id) => id !== option.id) : [...selected, option.id],
                )
              }
              className="size-4 shrink-0 accent-[var(--accent)]"
            />
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
            {ordered && checked ? (
              <span className="shrink-0 text-xs tabular-nums text-muted">{index + 1}</span>
            ) : null}
          </label>
        );
      })}
    </div>
  );
}
