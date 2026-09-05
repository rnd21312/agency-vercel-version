"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";
import { Loader2, Search, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";

const LABELS: Record<string, string> = {
  all: "All",
  draft: "Draft",
  in_review: "In review",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

/**
 * Status tabs and search for a content list.
 *
 * State lives in the URL so a filtered list is shareable and the back button
 * works. Search is debounced and pushed with `replace`, so typing does not
 * create a history entry per keystroke.
 */
export function ContentFilters({
  basePath,
  statuses,
  counts,
  trashCount,
  total,
}: {
  basePath: string;
  statuses: readonly string[];
  counts: Partial<Record<string, number>>;
  trashCount: number;
  total: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputId = useId();

  const urlQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQuery);
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  const [pending, startTransition] = useTransition();

  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setValue(urlQuery);
  }

  useEffect(() => {
    if (value === urlQuery) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      if (value.trim()) next.set("q", value.trim());
      else next.delete("q");
      next.delete("page");
      const qs = next.toString();
      startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const activeStatus = searchParams.get("status") ?? "all";
  const inTrash = searchParams.get("view") === "trash";

  const statusHref = (status: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("view");
    next.delete("page");
    if (status === "all") next.delete("status");
    else next.set("status", status);
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-accent sm:max-w-sm">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <label htmlFor={inputId} className="sr-only">
            Search
          </label>
          <input
            id={inputId}
            type="search"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Search by title or slug"
            className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
          />
          {pending ? <Loader2 className="size-4 animate-spin text-muted" aria-hidden /> : null}
        </div>
        <p aria-live="polite" className="text-sm text-muted">
          {total} {total === 1 ? "item" : "items"}
        </p>
      </div>

      <div className="-mx-4 overflow-x-auto px-4 md:-mx-7 md:px-7">
        <div role="tablist" aria-label="Filter by status" className="flex w-max min-w-full gap-1.5">
          {statuses.map((status) => {
            const active = !inTrash && activeStatus === status;
            const count = status === "all" ? undefined : counts[status];
            return (
              <Link
                key={status}
                role="tab"
                aria-selected={active}
                href={statusHref(status)}
                scroll={false}
                className={cn(
                  "flex min-h-[36px] items-center whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                  active
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-line text-muted hover:text-ink",
                )}
              >
                {LABELS[status] ?? status}
                {count !== undefined ? <span className="ms-1.5 opacity-70">{count}</span> : null}
              </Link>
            );
          })}

          {trashCount > 0 ? (
            <Link
              role="tab"
              aria-selected={inTrash}
              href={`${basePath}?view=trash`}
              scroll={false}
              className={cn(
                "flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs transition-colors",
                inTrash
                  ? "border-danger bg-danger/10 text-danger"
                  : "border-line text-muted hover:text-ink",
              )}
            >
              <Trash2 className="size-3.5" aria-hidden />
              Trash
              <span className="opacity-70">{trashCount}</span>
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
