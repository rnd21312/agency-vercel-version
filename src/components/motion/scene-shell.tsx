"use client";

import type { ReactNode, RefObject } from "react";

/**
 * The markup half of a sticky scene.
 *
 * A tall track with a one-viewport sticky panel inside it, framed to the shared
 * section measure. It exists so the four scenes on the home page cannot drift
 * apart in their scaffolding - only in their choreography.
 *
 * The track carries no height until the scene's effect measures one, so with
 * JavaScript unavailable, or under reduced motion, this collapses to an
 * ordinary section of exactly one viewport.
 */
export function SceneShell({
  track,
  panel,
  children,
  className = "",
  /** Set when the panel's own content needs to escape the 1400px measure. */
  bleed = false,
}: {
  track: RefObject<HTMLDivElement | null>;
  panel: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  className?: string;
  bleed?: boolean;
}) {
  return (
    <div ref={track} className="relative w-full">
      <div
        ref={panel}
        // `py-6` on small screens rather than `py-12`: the panel must not grow
        // past one viewport, or the browser scrolls it instead of holding it.
        className={`sticky top-0 flex min-h-[100svh] flex-col justify-center overflow-hidden py-6 md:py-12 ${className}`}
      >
        {/*
          Scenes animate this element, never the sticky panel itself. A
          transform on the sticky element is the one thing that can disturb the
          browser's own hold on it, and the hold is the whole point.
        */}
        <div data-scene-content className={bleed ? "w-full" : "section-frame"}>
          {children}
        </div>
      </div>
    </div>
  );
}
