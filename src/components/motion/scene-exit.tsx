"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Scene hand-off.
 *
 * As a section scrolls away, its parts separate along their own axes and the
 * whole thing defocuses, so one scene dissolves into the next instead of
 * simply sliding off. Mark the pieces that should come apart with
 * `data-scene-part`; anything unmarked travels with the section.
 *
 * Entry is deliberately the opposite and much shorter: parts converge and
 * sharpen. A long entrance delays the content the reader came for.
 *
 * `filter: blur()` is the one property here that is not free - it forces a
 * re-raster of the layer every frame it changes - so it is animated only on
 * the wrapper, never per part, and only across the exit.
 */
export function SceneExit({
  children,
  className,
  /** Fan-out distance in px for the furthest part. */
  spread = 140,
}: {
  children: React.ReactNode;
  className?: string;
  spread?: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const node = root.current;
    if (!node || reducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      const parts = gsap.utils.toArray<HTMLElement>("[data-scene-part]", node);
      if (parts.length === 0) return;

      // Entry: parts arrive from slightly apart and settle.
      gsap.from(parts, {
        y: (index) => (index % 2 === 0 ? 40 : 64),
        opacity: 0,
        duration: 0.9,
        ease: "power3.out",
        stagger: 0.08,
        // Never leave content hidden if the trigger fails to fire.
        immediateRender: false,
        scrollTrigger: { trigger: node, start: "top 85%", once: true },
      });

      // Exit: the scene comes apart and defocuses as it leaves.
      const exit = gsap.timeline({
        scrollTrigger: {
          trigger: node,
          start: "bottom 85%",
          end: "bottom top",
          scrub: 0.6,
        },
      });

      exit
        .to(
          parts,
          {
            // Alternate direction per part so the scene splits rather than drifts.
            x: (index) => (index % 2 === 0 ? -spread : spread) * (0.4 + (index % 3) * 0.3),
            y: (index) => (index % 3 === 0 ? -spread * 0.4 : spread * 0.3),
            rotationZ: (index) => (index % 2 === 0 ? -4 : 4),
            opacity: 0,
            ease: "none",
          },
          0,
        )
        .to(node, { filter: "blur(14px)", ease: "none" }, 0);
    }, node);

    return () => context.revert();
  }, [reducedMotion, spread]);

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}
