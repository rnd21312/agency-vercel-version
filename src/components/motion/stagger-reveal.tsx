"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Staggered entrance for the children of the element immediately before it.
 *
 * Placed as a sibling rather than a wrapper on purpose: wrapping a list would
 * put an element between `ul` and `li` and break the list semantics screen
 * readers rely on. Anchoring to the previous sibling also means the list keeps
 * its own markup and can stay a server component - no id plumbing, and no
 * `useId` (a hook, which a server component cannot call).
 *
 * Transform and opacity only, so a long grid does no layout work per frame.
 * Skipped entirely under reduced motion, leaving items at their natural state
 * rather than hidden.
 */
export function StaggerReveal({ step = 0.05 }: { step?: number }) {
  const marker = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = marker.current?.previousElementSibling as HTMLElement | null;
    if (!root) return;

    const items = Array.from(root.children) as HTMLElement[];
    if (items.length === 0) return;

    const context = gsap.context(() => {
      gsap.registerPlugin(ScrollTrigger);
      gsap.fromTo(
        items,
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: "power2.out",
          stagger: { each: step, from: "start" },
          scrollTrigger: { trigger: root, start: "top 92%", once: true },
        },
      );
    }, root);

    return () => context.revert();
  }, [step]);

  return <span ref={marker} hidden aria-hidden />;
}
