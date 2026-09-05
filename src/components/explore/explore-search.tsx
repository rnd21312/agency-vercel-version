"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

const RECENT_KEY = "nawa:recent-searches";
const RECENT_LIMIT = 6;
const DEBOUNCE_MS = 300;

/**
 * Explore search.
 *
 * The query lives in the URL, not in component state, so a filtered view is
 * shareable, survives refresh, and works with the browser's back button. Typing
 * is debounced and pushed with `replace` so a single search does not create one
 * history entry per keystroke.
 *
 * Recent searches are stored in localStorage only. They are the visitor's own
 * terms, never sent anywhere, and every read is wrapped because storage throws
 * outright in some privacy modes.
 */
function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function writeRecent(values: string[]) {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(values.slice(0, RECENT_LIMIT)));
  } catch {
    // Storage unavailable (private mode, blocked cookies). Not worth surfacing.
  }
}

export function ExploreSearch({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).explore;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputId = useId();
  const listId = `${inputId}-recent`;

  const urlQuery = searchParams.get("q") ?? "";
  const [value, setValue] = useState(urlQuery);
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  const [recent, setRecent] = useState<string[]>([]);
  const [focused, setFocused] = useState(false);
  const [pending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  // Adjusting state during render is the documented React pattern for deriving
  // from changed props, and avoids the extra commit an effect would cost. Keeps
  // the field in step when the URL changes elsewhere (back button, filter chip).
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setValue(urlQuery);
  }

  // Deep link from the mobile bottom bar: /explore?focus=search
  useEffect(() => {
    if (searchParams.get("focus") === "search") inputRef.current?.focus();
  }, [searchParams]);

  function pushQuery(next: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set("q", next);
    else params.delete("q");
    // A new search always restarts pagination.
    params.delete("cursor");
    params.delete("focus");
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  // Debounce so a request is not issued per keystroke.
  useEffect(() => {
    if (value === urlQuery) return;
    const timer = setTimeout(() => pushQuery(value.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function commit(term: string) {
    const trimmed = term.trim();
    if (!trimmed) return;
    const next = [trimmed, ...recent.filter((r) => r !== trimmed)].slice(0, RECENT_LIMIT);
    setRecent(next);
    writeRecent(next);
    pushQuery(trimmed);
  }

  function clearRecent() {
    setRecent([]);
    writeRecent([]);
  }

  return (
    <div className="relative">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          commit(value);
          inputRef.current?.blur();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          {t.searchLabel}
        </label>
        <div className="flex items-center gap-2 rounded-md border border-line bg-surface px-3 focus-within:border-accent">
          <Search className="size-[1.1rem] shrink-0 text-muted" aria-hidden />
          <input
            id={inputId}
            ref={inputRef}
            type="search"
            inputMode="search"
            autoComplete="off"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onFocus={() => {
              // Read storage only when the list is about to be shown, rather
              // than on every mount of every page that renders the field.
              setRecent(readRecent());
              setFocused(true);
            }}
            // Delay so a click on a recent term registers before the list closes.
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            placeholder={t.searchPlaceholder}
            aria-controls={recent.length ? listId : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
          />
          {pending ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted" aria-hidden />
          ) : null}
          {value ? (
            <button
              type="button"
              onClick={() => {
                setValue("");
                pushQuery("");
                inputRef.current?.focus();
              }}
              aria-label={t.clearSearch}
              className="tap-target grid size-9 shrink-0 place-items-center rounded text-muted hover:text-ink"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </form>

      {focused && recent.length > 0 && !value ? (
        <div
          id={listId}
          className="absolute inset-x-0 top-full z-30 mt-1 rounded-md border border-line bg-surface p-2"
        >
          <div className="flex items-center justify-between px-2 pb-1">
            <span className="text-xs uppercase tracking-[.14em] text-muted">
              {t.recentSearches}
            </span>
            <button
              type="button"
              onClick={clearRecent}
              className="rounded px-2 py-1 text-xs text-muted hover:text-ink"
            >
              {t.clearRecent}
            </button>
          </div>
          <ul>
            {recent.map((term) => (
              <li key={term}>
                <button
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    setValue(term);
                    commit(term);
                  }}
                  className={cn(
                    "flex min-h-[44px] w-full items-center gap-2 rounded px-2 text-start text-sm",
                    "hover:bg-surface-2",
                  )}
                >
                  <Search className="size-3.5 shrink-0 text-muted" aria-hidden />
                  <span className="truncate">{term}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
