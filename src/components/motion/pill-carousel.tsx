"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

export type CarouselPerson = {
  id: string;
  name: string;
  role: string;
  bio: string;
  photo: { url: string; alt: string } | null;
};

/**
 * First letters of the first two words. Works for Arabic names as well as
 * Latin ones, because it slices words rather than assuming an alphabet.
 */
function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => [...part][0] ?? "")
      .join("") || "—"
  );
}

/**
 * Team carousel.
 *
 * A scroll-snap rail rather than a JavaScript-driven slider: native scrolling
 * means touch momentum, trackpad gestures and keyboard scrolling all behave the
 * way the platform already does, and the rail still works if the arrow buttons
 * never hydrate.
 *
 * `scrollBy` is direction-agnostic because in RTL the browser reports scroll
 * offsets differently across engines; moving by a relative delta sidesteps that
 * entirely. The arrows are swapped for RTL so "next" is always the direction
 * the reader is travelling.
 *
 * Arrows are hidden from assistive technology: they duplicate scrolling that a
 * screen reader user performs natively, and the rail itself is focusable and
 * announced as a list.
 */
export function PillCarousel({
  people,
  locale,
  label,
}: {
  people: CarouselPerson[];
  locale: Locale;
  label: string;
}) {
  const rail = useRef<HTMLUListElement>(null);
  const t = getDictionary(locale).project;
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const rtl = locale === "ar";

  function step(direction: 1 | -1) {
    const node = rail.current;
    if (!node) return;
    const amount = node.clientWidth * 0.8 * direction * (rtl ? -1 : 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    node.scrollBy({ left: amount, behavior: reduce ? "auto" : "smooth" });
  }

  function onScroll() {
    const node = rail.current;
    if (!node) return;
    // `scrollLeft` is negative in RTL on some engines, so compare on magnitude.
    const offset = Math.abs(node.scrollLeft);
    setAtStart(offset < 8);
    setAtEnd(offset + node.clientWidth >= node.scrollWidth - 8);
  }

  return (
    <div className="relative">
      <ul
        ref={rail}
        onScroll={onScroll}
        aria-label={label}
        tabIndex={0}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {people.map((person) => (
          <li
            key={person.id}
            className="w-[16rem] shrink-0 snap-start sm:w-[18rem]"
          >
            <article className="pin-lift pin-zoom overflow-hidden rounded-[var(--radius-pin-lg,32px)] bg-surface-2">
              <div className="relative aspect-[3/4] w-full">
                {person.photo ? (
                  <Image
                    src={person.photo.url}
                    alt={person.photo.alt || person.name}
                    fill
                    sizes="18rem"
                    className="object-cover"
                  />
                ) : (
                  /* No portrait: a typographic monogram, not a stock face.
                     Recycling two library photographs across the whole team
                     read as four people who do not exist - a credibility
                     problem before it is a design one. This says "no photo
                     yet" honestly and still composes. */
                  <span
                    aria-hidden
                    className="absolute inset-0 grid place-items-center bg-surface-2 text-[3.5rem] font-light tracking-tight text-muted/45"
                    style={{ fontFamily: "var(--font-serif), serif" }}
                  >
                    {initials(person.name)}
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="text-lg font-bold leading-tight">{person.name}</h3>
                {person.role ? <p className="mt-1 text-sm text-muted">{person.role}</p> : null}
              </div>
            </article>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          disabled={atStart}
          onClick={() => step(-1)}
          className={cn(
            "grid size-11 place-items-center rounded-full bg-surface-2 text-ink transition-opacity",
            atStart && "opacity-30",
          )}
        >
          {rtl ? <ChevronRight className="size-5" /> : <ChevronLeft className="size-5" />}
          <span className="sr-only">{t.previousMedia}</span>
        </button>
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          disabled={atEnd}
          onClick={() => step(1)}
          className={cn(
            "grid size-11 place-items-center rounded-full bg-surface-2 text-ink transition-opacity",
            atEnd && "opacity-30",
          )}
        >
          {rtl ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
          <span className="sr-only">{t.nextMedia}</span>
        </button>
      </div>
    </div>
  );
}
