"use client";

import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";
import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";
import type { Heading } from "@/lib/toc";

/**
 * Table of contents with a reading-progress indicator.
 *
 * The active heading is tracked with an IntersectionObserver rather than a
 * scroll handler, so nothing runs on the main thread between intersections.
 * The rootMargin biases the "active" band toward the top of the viewport, which
 * matches where a reader's eye actually is.
 *
 * Anchors are real links: with JavaScript unavailable the list still navigates,
 * it simply stops highlighting.
 */
export function TableOfContents({
  headings,
  locale,
}: {
  headings: Heading[];
  locale: Locale;
}) {
  const t = getDictionary(locale).blog;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const observed = useRef<Element[]>([]);

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((el): el is HTMLElement => el !== null);
    observed.current = elements;

    const observer = new IntersectionObserver(
      (entries) => {
        // Prefer the topmost heading currently in the active band.
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 },
    );

    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [headings]);

  useEffect(() => {
    // Reading progress. Passive listener, and the work is a single division.
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(1, window.scrollY / scrollable) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (headings.length < 2) return null;

  return (
    <nav aria-labelledby="toc-heading" className="text-sm">
      <h2 id="toc-heading" className="mb-3 text-xs uppercase tracking-[.14em] text-muted">
        {t.tableOfContents}
      </h2>

      {/* Progress rail. Uses a logical inline start so it mirrors in RTL. */}
      <div className="relative">
        <span aria-hidden className="absolute inset-y-0 start-0 w-px bg-line" />
        <span
          aria-hidden
          className="absolute start-0 top-0 w-px origin-top bg-accent transition-[height] duration-150"
          style={{ height: `${progress * 100}%` }}
        />

        <ul className="space-y-1 ps-4">
          {headings.map((heading) => (
            <li key={heading.id} style={{ paddingInlineStart: (heading.level - 2) * 12 }}>
              <a
                href={`#${heading.id}`}
                aria-current={activeId === heading.id ? "location" : undefined}
                className={cn(
                  "block rounded py-1 transition-colors",
                  activeId === heading.id ? "text-accent" : "text-muted hover:text-ink",
                )}
              >
                {heading.text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
