"use client";

import { useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * The header search field.
 *
 * A pill-shaped field anchored in the centre of the nav, per bunqlabs.com-design.md. It is a
 * real `<form>`: submitting navigates to Explore with the query in the URL, so
 * the result is shareable and the back button works. That also means it degrades
 * to a normal navigation if JavaScript has not loaded.
 *
 * On Explore itself it updates the existing query rather than starting a new
 * one, so the visitor does not lose their sort or filters mid-search.
 */
export function HeaderSearch({ locale, className }: { locale: Locale; className?: string }) {
  const t = getDictionary(locale).explore;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const onExplore = pathname === `/${locale}/explore`;
  const urlQuery = onExplore ? (searchParams.get("q") ?? "") : "";

  const [value, setValue] = useState(urlQuery);
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);
  const [focused, setFocused] = useState(false);

  // Derived during render, the documented React pattern for syncing to a prop
  // change without an effect.
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setValue(urlQuery);
  }

  function submit(query: string) {
    const next = new URLSearchParams(onExplore ? searchParams.toString() : "");
    if (query.trim()) next.set("q", query.trim());
    else next.delete("q");
    const qs = next.toString();
    router.push(`/${locale}/explore${qs ? `?${qs}` : ""}`);
  }

  return (
    <form
      role="search"
      // `pin-search-pill` opts this field into the pill treatment in
      // styles/forms.css. It is an explicit class rather than a `form[role=search]`
      // selector because Explore's search is a boxed field, and a blanket
      // selector styled it as a pill inside its own box.
      className={cn("pin-search-pill relative w-full", className)}
      onSubmit={(event) => {
        event.preventDefault();
        submit(value);
      }}
    >
      <label htmlFor={inputId} className="sr-only">
        {t.searchLabel}
      </label>
      <Search
        className="pointer-events-none absolute start-4 top-1/2 size-[1.05rem] -translate-y-1/2 text-muted"
        aria-hidden
      />
      <input
        id={inputId}
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={t.searchPlaceholder}
        // 48px tall pill, cream by default, flipping to canvas on focus.
        className={cn(
          "h-12 w-full rounded-full ps-11 pe-11 text-base outline-none transition-colors",
          "placeholder:text-muted",
          focused ? "bg-canvas ring-2 ring-ink" : "bg-surface-2",
        )}
      />
      {value ? (
        <button
          type="button"
          aria-label={t.clearSearch}
          onClick={() => {
            setValue("");
            inputRef.current?.focus();
            if (onExplore) submit("");
          }}
          className="absolute end-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" aria-hidden />
        </button>
      ) : null}
    </form>
  );
}
