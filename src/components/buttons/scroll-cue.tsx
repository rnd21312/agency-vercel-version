"use client";

import { useEffect, useState } from "react";

import { getDictionary } from "@/lib/dictionary";
import type { Locale } from "@/lib/i18n";

/**
 * Scroll cue.
 *
 * A pill outline with a dot that falls and repeats, hinting that the hero is
 * not the whole page. It is a real button, not a decoration: clicking it scrolls
 * to the next section, which gives keyboard and switch users the same shortcut
 * a mouse user gets by scrolling.
 *
 * It hides once the reader has scrolled, because a cue for something already
 * discovered is just clutter.
 */
export function ScrollCue({ locale, targetId }: { locale: Locale; targetId: string }) {
  const t = getDictionary(locale).common;
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onScroll = () => setHidden(window.scrollY > 120);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label={t.scrollDown}
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : 0}
      onClick={() => {
        const target = document.getElementById(targetId);
        if (!target) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }}
      className={`group mx-auto grid h-11 w-7 place-items-start rounded-full border-2 border-ink/30 pt-2 transition-opacity duration-300 hover:border-accent ${
        hidden ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <span className="scroll-cue-dot block size-1.5 rounded-full bg-ink/60 group-hover:bg-accent" />
    </button>
  );
}
