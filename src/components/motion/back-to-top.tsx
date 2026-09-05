"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Back-to-top control.
 *
 * Appears after two viewport heights of scrolling. Sits above the mobile bottom
 * navigation rather than on top of it, and uses logical inset so it lands on
 * the correct side in Arabic without a second rule.
 *
 * Scrolling honours the visitor's motion preference: `smooth` is not forced on
 * someone who asked for reduced motion.
 */
export function BackToTop({ locale }: { locale: Locale }) {
  const t = getDictionary(locale).common;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > window.innerHeight * 2);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label={t.backToTop}
      // Kept in the DOM so it can transition, but removed from the tab order
      // and the accessibility tree while it is invisible.
      aria-hidden={!shown}
      tabIndex={shown ? 0 : -1}
      onClick={() => {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      }}
      className={`fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] end-4 z-40 grid size-12 place-items-center rounded-full bg-ink text-[var(--canvas)] transition-[opacity,transform] duration-300 lg:bottom-6 ${
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0"
      }`}
    >
      <ArrowUp className="size-5" aria-hidden />
    </button>
  );
}
