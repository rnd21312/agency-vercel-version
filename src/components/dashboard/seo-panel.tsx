"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { env } from "@/lib/public-env";

/**
 * Per-locale SEO editor with live search and social previews.
 *
 * The values written here are read by `generateMetadata` on the public route,
 * so the preview reflects what will actually be rendered - it is not a mockup.
 * Length guidance uses characters because that is what an editor can act on;
 * Google truncates on pixel width, so these are warnings, never blocks.
 */

export type SeoValue = {
  title: string | null;
  description: string | null;
  noIndex: boolean;
  ogMediaId: string | null;
  canonicalUrl: string | null;
};

const TITLE_MAX = 60;
const DESCRIPTION_MAX = 158;

export function SeoPanel({
  value,
  onChange,
  media,
  previewPath,
  fallbackTitle,
  fallbackDescription,
}: {
  value: { en: SeoValue; ar: SeoValue };
  onChange: (next: { en: SeoValue; ar: SeoValue }) => void;
  media: { id: string; url: string; altEn: string | null; kind: string }[];
  previewPath: string;
  fallbackTitle: { en: string; ar: string };
  fallbackDescription: { en: string; ar: string };
}) {
  const [locale, setLocale] = useState<"en" | "ar">("en");
  const current = value[locale];

  const effectiveTitle = current.title || fallbackTitle[locale] || "Untitled";
  const effectiveDescription = current.description || fallbackDescription[locale] || "";

  function set<K extends keyof SeoValue>(key: K, next: SeoValue[K]) {
    onChange({ ...value, [locale]: { ...current, [key]: next } });
  }

  const titleLength = effectiveTitle.length;
  const descriptionLength = effectiveDescription.length;

  return (
    <section className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Search &amp; social</h2>
        <div role="tablist" aria-label="SEO language" className="flex gap-1">
          {(["en", "ar"] as const).map((code) => (
            <button
              key={code}
              type="button"
              role="tab"
              aria-selected={locale === code}
              onClick={() => setLocale(code)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs uppercase",
                locale === code
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line text-muted hover:text-ink",
              )}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <label className="block">
          <span className="flex items-center justify-between text-xs uppercase tracking-[.14em] text-muted">
            SEO title
            <span className={cn("tabular-nums", titleLength > TITLE_MAX && "text-warning")}>
              {titleLength}/{TITLE_MAX}
            </span>
          </span>
          <Input
            dir={locale === "ar" ? "rtl" : "ltr"}
            value={current.title ?? ""}
            placeholder={fallbackTitle[locale]}
            onChange={(event) => set("title", event.target.value || null)}
          />
          {titleLength > TITLE_MAX ? (
            <span className="mt-1 block text-xs text-warning">
              Longer than {TITLE_MAX} characters; search results may truncate it.
            </span>
          ) : null}
        </label>

        <label className="block">
          <span className="flex items-center justify-between text-xs uppercase tracking-[.14em] text-muted">
            Meta description
            <span
              className={cn(
                "tabular-nums",
                descriptionLength > DESCRIPTION_MAX && "text-warning",
              )}
            >
              {descriptionLength}/{DESCRIPTION_MAX}
            </span>
          </span>
          <Textarea
            dir={locale === "ar" ? "rtl" : "ltr"}
            rows={3}
            value={current.description ?? ""}
            placeholder={fallbackDescription[locale]}
            onChange={(event) => set("description", event.target.value || null)}
          />
          {descriptionLength === 0 ? (
            <span className="mt-1 block text-xs text-warning">
              No description: search engines will invent one from the page text.
            </span>
          ) : null}
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Canonical URL</span>
            <Input
              value={current.canonicalUrl ?? ""}
              placeholder={`${env.siteUrl}/${locale}${previewPath}`}
              onChange={(event) => set("canonicalUrl", event.target.value || null)}
            />
          </label>
          <label className="block">
            <span className="text-xs uppercase tracking-[.14em] text-muted">Social image</span>
            <select
              value={current.ogMediaId ?? ""}
              onChange={(event) => set("ogMediaId", event.target.value || null)}
              className="mt-2 h-11 w-full rounded-md border border-line bg-surface px-3 text-sm"
            >
              <option value="">Use the cover image</option>
              {media
                .filter((m) => m.kind === "image")
                .map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.altEn || asset.url.split("/").pop()}
                  </option>
                ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={current.noIndex}
            onChange={(event) => set("noIndex", event.target.checked)}
            className="size-4 accent-[var(--accent)]"
          />
          Ask search engines not to index this page
        </label>

        {/* Search preview: the same strings the public route will render. */}
        <div className="rounded-md border border-line bg-surface-2 p-3">
          <p className="text-xs uppercase tracking-[.14em] text-muted">Search preview</p>
          <div className="mt-2" dir={locale === "ar" ? "rtl" : "ltr"}>
            <p className="truncate text-xs text-muted">
              {env.siteUrl.replace(/^https?:\/\//, "")} › {locale} ›{" "}
              {previewPath.replace(/^\//, "")}
            </p>
            <p className="mt-0.5 truncate text-base text-accent">{effectiveTitle}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted">
              {effectiveDescription || "No description set."}
            </p>
          </div>
          {current.noIndex ? (
            <p className="mt-2 text-xs text-warning">
              Marked no-index: this page will not appear in search results at all.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
