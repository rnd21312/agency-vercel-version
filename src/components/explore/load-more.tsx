"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { ExploreTile as Tile } from "@/services/explore.service";
import { ExploreGrid } from "./explore-grid";
import { Button } from "@/components/ui/button";

/**
 * Appends further pages of Explore results.
 *
 * The first page is server-rendered; this component only fetches what the
 * reader actually scrolls to, so the initial payload never contains the whole
 * catalogue. An IntersectionObserver triggers the fetch automatically, and an
 * explicit button remains as the accessible, keyboard-reachable control - and
 * as the fallback when the observer never fires (reduced data, no JS layout).
 */
export function LoadMore({
  locale,
  initialCursor,
  initialCount,
}: {
  locale: Locale;
  initialCursor: string | null;
  /** Number of server-rendered tiles, so the large-tile rhythm continues. */
  initialCount: number;
}) {
  const t = getDictionary(locale).explore;
  const searchParams = useSearchParams();
  const [pages, setPages] = useState<Tile[][]>([]);
  const [cursor, setCursor] = useState(initialCursor);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  // A filter change re-renders the server page; drop anything appended for the
  // previous query so results from two different searches never mix. Done
  // during render rather than in an effect so the stale pages are never painted.
  const key = searchParams.toString();
  if (key !== lastKey) {
    setLastKey(key);
    setPages([]);
    setCursor(initialCursor);
    setError(false);
  }

  const loadNext = useCallback(async () => {
    if (!cursor || loading) return;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams(searchParams.toString());
      params.set("locale", locale);
      params.set("cursor", cursor);
      params.delete("focus");
      const response = await fetch(`/api/explore?${params.toString()}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const page: { items: Tile[]; nextCursor: string | null } = await response.json();
      setPages((prev) => [...prev, page.items]);
      setCursor(page.nextCursor);
    } catch {
      // Surface a retry rather than silently stopping the feed.
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [cursor, loading, locale, searchParams]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !cursor) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void loadNext();
      },
      // Start fetching slightly before the sentinel is visible.
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, loadNext]);

  // Running start index per appended page, computed without mutating across
  // renders so the large-tile rhythm stays stable.
  const offsets = pages.reduce<{ values: number[]; next: number }>(
    (acc, tiles) => {
      acc.values.push(acc.next);
      acc.next += tiles.length;
      return acc;
    },
    { values: [], next: initialCount },
  ).values;

  return (
    <>
      {pages.map((tiles, index) => (
        <ExploreGrid
          key={index}
          tiles={tiles}
          locale={locale}
          startIndex={offsets[index] ?? initialCount}
          className="mt-1 sm:mt-2 md:mt-3"
        />
      ))}

      <div ref={sentinel} className="mt-8 flex flex-col items-center gap-3">
        {error ? (
          <>
            <p role="alert" className="text-sm text-danger">
              {t.error}
            </p>
            <Button variant="outline" onClick={() => void loadNext()}>
              {t.retry}
            </Button>
          </>
        ) : cursor ? (
          <Button variant="outline" onClick={() => void loadNext()} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {t.loading}
              </>
            ) : (
              t.loadMore
            )}
          </Button>
        ) : (
          <p className="text-sm text-muted">{t.endOfResults}</p>
        )}
      </div>

      {/* Announces new results to screen readers without moving focus. */}
      <p aria-live="polite" className="sr-only">
        {loading ? t.loading : ""}
      </p>
    </>
  );
}
