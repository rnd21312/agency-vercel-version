"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { ExploreSort } from "@/services/explore.service";

/**
 * Sort control and active filter chips.
 *
 * Everything is a real link that changes the URL, so filters are shareable and
 * the back button undoes them. No client state is held here at all.
 */

function withParam(
  current: URLSearchParams,
  key: string,
  value: string | null,
): string {
  const params = new URLSearchParams(current.toString());
  if (value === null) params.delete(key);
  else params.set(key, value);
  // Any filter change restarts pagination.
  params.delete("cursor");
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function ExploreControls({
  locale,
  tags,
  services,
  resultCount,
}: {
  locale: Locale;
  tags: { slug: string; name: string; count: number }[];
  services: { slug: string; name: string }[];
  resultCount: number;
}) {
  const t = getDictionary(locale).explore;
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const activeSort = (searchParams.get("sort") ?? "featured") as ExploreSort;
  const activeTag = searchParams.get("tag");
  const activeService = searchParams.get("service");
  const activeHashtag = searchParams.get("hashtag");
  const activeQuery = searchParams.get("q");

  const sorts: { value: ExploreSort; label: string }[] = [
    { value: "featured", label: t.sortFeatured },
    { value: "newest", label: t.sortNewest },
    { value: "oldest", label: t.sortOldest },
    { value: "views", label: t.sortViews },
  ];

  const hasFilters = Boolean(activeTag || activeService || activeHashtag || activeQuery);

  return (
    <div className="space-y-3">
      {/* Sort. Horizontally scrollable on narrow screens rather than wrapping
          into a tall block that pushes the grid off-screen. */}
      <div className="-mx-gutter overflow-x-auto px-gutter">
        <div
          role="group"
          aria-label={t.sort}
          className="flex w-max min-w-full items-center gap-2"
        >
          {sorts.map((sort) => {
            const active = activeSort === sort.value;
            return (
              <Link
                key={sort.value}
                href={`${pathname}${withParam(searchParams, "sort", sort.value)}`}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cn(
                  "flex min-h-[40px] items-center whitespace-nowrap rounded-full border px-4 text-sm transition-colors",
                  active
                    ? "border-accent bg-accent text-[var(--on-accent)]"
                    : "border-line text-muted hover:border-accent hover:text-ink",
                )}
              >
                {sort.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Tag and service chips. */}
      {(tags.length > 0 || services.length > 0) && (
        <div className="-mx-gutter overflow-x-auto px-gutter">
          <div className="flex w-max min-w-full items-center gap-2">
            {tags.slice(0, 12).map((tag) => {
              const active = activeTag === tag.slug;
              return (
                <Link
                  key={tag.slug}
                  href={`${pathname}${withParam(searchParams, "tag", active ? null : tag.slug)}`}
                  scroll={false}
                  className={cn(
                    "flex min-h-[36px] items-center whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-line text-muted hover:text-ink",
                  )}
                >
                  {tag.name}
                  <span className="ms-1.5 text-[10px] opacity-70">{tag.count}</span>
                </Link>
              );
            })}
            {services.map((service) => {
              const active = activeService === service.slug;
              return (
                <Link
                  key={service.slug}
                  href={`${pathname}${withParam(searchParams, "service", active ? null : service.slug)}`}
                  scroll={false}
                  className={cn(
                    "flex min-h-[36px] items-center whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                    active
                      ? "border-accent bg-accent-soft text-ink"
                      : "border-line text-muted hover:text-ink",
                  )}
                >
                  {service.name}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <p aria-live="polite" className="text-sm text-muted">
          {t.resultsCount(resultCount)}
        </p>
        {hasFilters ? (
          <Link
            href={pathname}
            scroll={false}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-line px-3 text-xs text-muted hover:text-ink"
          >
            <X className="size-3.5" aria-hidden />
            {t.clearFilters}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
