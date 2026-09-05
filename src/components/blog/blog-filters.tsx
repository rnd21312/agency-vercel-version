"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

type Facet = { slug: string; name: string; count: number };

/**
 * Archive search and filters.
 *
 * Every control writes to the URL, so a filtered archive is shareable, the back
 * button undoes it, and the server does the filtering. Search is debounced and
 * uses `replace` so typing does not fill the history stack.
 */
export function BlogFilters({
  locale,
  categories,
  tags,
  total,
}: {
  locale: Locale;
  categories: Facet[];
  tags: Facet[];
  total: number;
}) {
  const t = getDictionary(locale).blog;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputId = useId();

  const urlQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQuery);
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  const [pending, startTransition] = useTransition();

  // Derive from the URL during render rather than in an effect.
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setValue(urlQuery);
  }

  function push(next: URLSearchParams) {
    // Any filter change returns to page one; staying on page 5 of a new,
    // shorter result set would show an empty page.
    next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  useEffect(() => {
    if (value === urlQuery) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (value.trim()) next.set("q", value.trim());
      else next.delete("q");
      push(next);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function toggle(key: string, slug: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (next.get(key) === slug) next.delete(key);
    else next.set(key, slug);
    return `${pathname}?${(() => {
      next.delete("page");
      return next.toString();
    })()}`;
  }

  const activeCategory = searchParams.get("category");
  const activeTag = searchParams.get("tag");
  const activeSort = searchParams.get("sort") ?? "newest";
  const hasFilters = Boolean(activeCategory || activeTag || urlQuery || searchParams.get("author"));

  const sortHref = (sort: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("sort", sort);
    next.delete("page");
    return `${pathname}?${next.toString()}`;
  };

  return (
    <div className="mb-8 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-accent sm:max-w-md">
          <Search className="size-[1.05rem] shrink-0 text-muted" aria-hidden />
          <label htmlFor={inputId} className="sr-only">
            {t.searchPlaceholder}
          </label>
          <input
            id={inputId}
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={t.searchPlaceholder}
            className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
          {pending ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden /> : null}
        </div>

        <div className="flex items-center gap-2">
          {(["newest", "oldest"] as const).map((sort) => (
            <Link
              key={sort}
              href={sortHref(sort)}
              scroll={false}
              aria-current={activeSort === sort ? "true" : undefined}
              className={cn(
                "flex min-h-[40px] items-center rounded-full border px-4 text-sm transition-colors",
                activeSort === sort
                  ? "border-accent bg-accent text-on-accent"
                  : "border-line text-muted hover:text-ink",
              )}
            >
              {sort === "newest" ? t.sortNewest : t.sortOldest}
            </Link>
          ))}
        </div>
      </div>

      {(categories.length > 0 || tags.length > 0) && (
        <div className="-mx-gutter overflow-x-auto px-gutter">
          <div className="flex w-max min-w-full items-center gap-2">
            {categories.map((category) => (
              <Link
                key={category.slug}
                href={toggle("category", category.slug)}
                scroll={false}
                className={cn(
                  "flex min-h-[36px] items-center whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                  activeCategory === category.slug
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {category.name}
                <span className="ms-1.5 opacity-70">{category.count}</span>
              </Link>
            ))}
            {tags.map((tag) => (
              <Link
                key={tag.slug}
                href={toggle("tag", tag.slug)}
                scroll={false}
                className={cn(
                  "flex min-h-[36px] items-center whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                  activeTag === tag.slug
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <p aria-live="polite" className="text-sm text-muted">
          {t.articleCount(total)}
        </p>
        {hasFilters ? (
          <Link
            href={pathname}
            scroll={false}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-line px-3 text-xs text-muted hover:text-ink"
          >
            <X className="size-3.5" aria-hidden />
            {getDictionary(locale).explore.clearFilters}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
