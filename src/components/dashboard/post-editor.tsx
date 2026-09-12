"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ExternalLink, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RichTextEditor, type MediaOption } from "@/components/dashboard/rich-text-editor";
import { SeoPanel, type SeoValue } from "@/components/dashboard/seo-panel";
import { PublishPanel } from "@/components/dashboard/publish-panel";
import { savePostAction } from "@/actions/posts.action";
import { slugify } from "@/lib/slug";

/**
 * Article editor.
 *
 * Same autosave contract as the project editor: debounced save, a visible save
 * state that only says "saved" after the server confirms, and a publish path
 * that flushes unsaved edits first.
 *
 * The two locales share one editor instance, keyed by locale so ProseMirror
 * rebuilds with the correct writing direction rather than trying to flip an
 * existing document.
 */

export type PostEditorProps = {
  id: string;
  status: string;
  previewToken: string;
  canPublish: boolean;
  publishedAt: string | null;
  scheduledFor: string | null;
  initial: {
    slug: string;
    authorId: string | null;
    categoryId: string | null;
    coverMediaId: string | null;
    featured: boolean;
    titleEn: string;
    excerptEn: string;
    bodyEn: string;
    titleAr: string;
    excerptAr: string;
    bodyAr: string;
    tagIds: string[];
    hashtags: string;
    seo: { en: SeoValue; ar: SeoValue };
  };
  options: {
    categories: { id: string; name: string }[];
    tags: { id: string; name: string }[];
    authors: { id: string; name: string }[];
    media: MediaOption[];
  };
};

type SaveState = "idle" | "saving" | "saved" | "error";

export function PostEditor(props: PostEditorProps) {
  const [form, setForm] = useState(props.initial);
  const [locale, setLocale] = useState<"en" | "ar">("en");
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
    const result = await savePostAction({
      id: props.id,
      slug: form.slug,
      authorId: form.authorId,
      categoryId: form.categoryId,
      coverMediaId: form.coverMediaId,
      featured: form.featured,
      translations: {
        en: { title: form.titleEn, excerpt: form.excerptEn, body: form.bodyEn },
        ar: { title: form.titleAr, excerpt: form.excerptAr, body: form.bodyAr },
      },
      tagIds: form.tagIds,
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

  useEffect(() => {
    if (!dirty) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 2000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [form, dirty, save]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const isArabic = locale === "ar";
  const title = isArabic ? form.titleAr : form.titleEn;
  const excerpt = isArabic ? form.excerptAr : form.excerptEn;
  const body = isArabic ? form.bodyAr : form.bodyEn;

  const previewUrl = `/${locale}/blog/${form.slug}?preview=${props.previewToken}`;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start">
      <div className="space-y-6">
        <section className="space-y-4 rounded-lg border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Article</h2>
            <div role="tablist" aria-label="Content language" className="flex gap-1">
              {(["en", "ar"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  role="tab"
                  aria-selected={locale === code}
                  onClick={() => setLocale(code)}
                  className={cn(
                    "min-h-[36px] rounded-full border px-3 text-xs uppercase",
                    locale === code
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-line text-muted hover:text-ink",
                  )}
                >
                  {code === "en" ? "English" : "العربية"}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Title</span>
            <Input
              dir={isArabic ? "rtl" : "ltr"}
              value={title}
              onChange={(event) => set(isArabic ? "titleAr" : "titleEn", event.target.value)}
              aria-invalid={Boolean(fieldErrors[`translations.${locale}.title`])}
            />
            {fieldErrors[`translations.${locale}.title`] ? (
              <span className="mt-1 block text-xs text-danger">
                {fieldErrors[`translations.${locale}.title`]}
              </span>
            ) : null}
          </label>

          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Excerpt</span>
            <Textarea
              dir={isArabic ? "rtl" : "ltr"}
              rows={3}
              value={excerpt}
              onChange={(event) => set(isArabic ? "excerptAr" : "excerptEn", event.target.value)}
            />
            <span className="mt-1 block text-xs text-muted">
              Shown on the blog archive and used as the default meta description.
            </span>
          </label>

          <div>
            <p className="mb-2 text-xs uppercase tracking-[.14em] text-muted">Body</p>
            <RichTextEditor
              key={locale}
              value={body}
              onChange={(html) => set(isArabic ? "bodyAr" : "bodyEn", html)}
              dir={isArabic ? "rtl" : "ltr"}
              media={props.options.media}
              placeholder={isArabic ? "اكتب المقال هنا…" : "Write the article…"}
              label={isArabic ? "Arabic article body" : "English article body"}
            />
          </div>

          {/* The other language is never hidden away entirely: a bilingual site
              should not ship an article that exists in only one. */}
          {(isArabic ? form.titleEn : form.titleAr).trim() === "" ? (
            <p className="rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              This article has no {isArabic ? "English" : "Arabic"} title yet. Readers on that
              locale will see the other language.
            </p>
          ) : null}
        </section>

        <SeoPanel
          value={form.seo}
          onChange={(next) => set("seo", next)}
          media={props.options.media}
          previewPath={`/blog/${form.slug}`}
          fallbackTitle={{ en: form.titleEn, ar: form.titleAr }}
          fallbackDescription={{ en: form.excerptEn, ar: form.excerptAr }}
        />
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20">
        <PublishPanel
          kind="post"
          id={props.id}
          status={props.status}
          canPublish={props.canPublish}
          publishedAt={props.publishedAt}
          scheduledFor={props.scheduledFor}
          onBeforeAction={async () => (dirty ? save() : true)}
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

        <section className="space-y-3 rounded-lg border border-line bg-surface p-4">
          <h2 className="text-sm font-semibold">Details</h2>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Slug</span>
            <Input
              dir="ltr"
              value={form.slug}
              onChange={(event) => set("slug", event.target.value)}
              onBlur={(event) => set("slug", slugify(event.target.value))}
              aria-invalid={Boolean(fieldErrors.slug)}
            />
            {fieldErrors.slug ? (
              <span className="mt-1 block text-xs text-danger">{fieldErrors.slug}</span>
            ) : null}
            <span className="mt-1 block text-xs text-muted">
              Changing the slug of a published article creates a redirect from the old URL.
            </span>
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Author</span>
            <select
              value={form.authorId ?? ""}
              onChange={(event) => set("authorId", event.target.value || null)}
              className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
            >
              <option value="">No author</option>
              {props.options.authors.map((author) => (
                <option key={author.id} value={author.id}>
                  {author.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Category</span>
            <select
              value={form.categoryId ?? ""}
              onChange={(event) => set("categoryId", event.target.value || null)}
              className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
            >
              <option value="">No category</option>
              {props.options.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.featured}
              onChange={(event) => set("featured", event.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            Feature at the top of the blog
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
          <h2 className="text-sm font-semibold">Tags</h2>
          <div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded border border-line p-2">
            {props.options.tags.length === 0 ? (
              <p className="p-2 text-xs text-muted">No tags defined yet.</p>
            ) : null}
            {props.options.tags.map((tag) => {
              const checked = form.tagIds.includes(tag.id);
              return (
                <label key={tag.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      set(
                        "tagIds",
                        checked
                          ? form.tagIds.filter((id) => id !== tag.id)
                          : [...form.tagIds, tag.id],
                      )
                    }
                    className="size-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span className="min-w-0 flex-1 truncate">{tag.name}</span>
                </label>
              );
            })}
          </div>
          <label className="mt-4 block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Hashtags</span>
            <Input
              dir="ltr"
              value={form.hashtags}
              placeholder="#strategy #motion"
              onChange={(event) => set("hashtags", event.target.value)}
            />
          </label>
        </section>
      </aside>

      {dirty ? (
        <p
          role="status"
          className="fixed bottom-4 start-1/2 z-40 -translate-x-1/2 rounded-full border border-warning bg-[color-mix(in_srgb,var(--warning)_14%,var(--surface))] px-4 py-2 text-xs"
        >
          Unsaved changes — autosaving…
        </p>
      ) : null}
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
