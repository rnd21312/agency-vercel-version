"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import { direction, type Locale } from "@/lib/i18n";

/**
 * Numbered pagination.
 *
 * Real links with real hrefs, so pages are crawlable and shareable and the
 * whole control works without JavaScript. Chevrons follow the writing
 * direction, so "previous" points the way the reader expects in Arabic.
 */
export function Pagination({
  locale,
  page,
  totalPages,
  basePath,
}: {
  locale: Locale;
  page: number;
  totalPages: number;
  basePath: string;
}) {
  const t = getDictionary(locale).blog;
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const rtl = direction(locale) === "rtl";

  if (totalPages <= 1) return null;

  const href = (target: number) => {
    const next = new URLSearchParams(searchParams.toString());
    if (target <= 1) next.delete("page");
    else next.set("page", String(target));
    const qs = next.toString();
    return qs ? `${pathname || basePath}?${qs}` : pathname || basePath;
  };

  // A compact window around the current page, always including first and last.
  const numbers = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1,
  );

  const Previous = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;

  return (
    <nav aria-label={t.page(page)} className="mt-10 flex items-center justify-center gap-1">
      <Link
        href={href(page - 1)}
        aria-disabled={page === 1}
        tabIndex={page === 1 ? -1 : undefined}
        className={cn(
          "grid size-11 place-items-center rounded-md border border-line transition-colors",
          page === 1 ? "pointer-events-none opacity-40" : "hover:border-accent",
        )}
      >
        <Previous className="size-4" aria-hidden />
        <span className="sr-only">{t.previousPost}</span>
      </Link>

      {numbers.map((n, index) => (
        <span key={n} className="flex items-center gap-1">
          {index > 0 && n - numbers[index - 1] > 1 ? (
            <span className="px-1 text-muted" aria-hidden>
              …
            </span>
          ) : null}
          <Link
            href={href(n)}
            aria-current={n === page ? "page" : undefined}
            className={cn(
              "grid size-11 place-items-center rounded-md border text-sm tabular-nums transition-colors",
              n === page
                ? "border-accent bg-accent text-on-accent"
                : "border-line text-muted hover:border-accent hover:text-ink",
            )}
          >
            {n}
          </Link>
        </span>
      ))}

      <Link
        href={href(page + 1)}
        aria-disabled={page === totalPages}
        tabIndex={page === totalPages ? -1 : undefined}
        className={cn(
          "grid size-11 place-items-center rounded-md border border-line transition-colors",
          page === totalPages ? "pointer-events-none opacity-40" : "hover:border-accent",
        )}
      >
        <Next className="size-4" aria-hidden />
        <span className="sr-only">{t.nextPost}</span>
      </Link>
    </nav>
  );
}
