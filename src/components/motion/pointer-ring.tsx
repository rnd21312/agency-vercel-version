"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

/**
 * Custom pointer ring.
 *
 * A small ring that trails the cursor and expands over interactive elements.
 * Strictly an enhancement:
 *
 * - `pointer-events: none`, so it can never intercept a click.
 * - Mounted only on devices with a fine pointer and only when the visitor has
 *   not asked for reduced motion. A touch device gets nothing.
 * - The native cursor is left visible. Hiding it is the usual mistake: it
 *   breaks text selection affordance and hurts anyone who relies on the system
 *   cursor size or high-contrast settings.
 *
 * Position is written with `gsap.quickTo`, which reuses one tween instead of
 * allocating per event, so it stays cheap during fast movement.
 */
const INTERACTIVE = 'a, button, [role="button"], input, textarea, select, summary';

export function PointerRing() {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(fine.matches && !still.matches);
    update();
    fine.addEventListener("change", update);
    still.addEventListener("change", update);
    return () => {
      fine.removeEventListener("change", update);
      still.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node) return;

    const moveX = gsap.quickTo(node, "x", { duration: 0.35, ease: "power3" });
    const moveY = gsap.quickTo(node, "y", { duration: 0.35, ease: "power3" });

    let visible = false;
    function onMove(event: PointerEvent) {
      if (!visible) {
        visible = true;
        gsap.to(node, { autoAlpha: 1, duration: 0.2 });
      }
      moveX(event.clientX);
      moveY(event.clientY);
    }

    function onOver(event: PointerEvent) {
      const target = event.target as Element | null;
      const active = Boolean(target?.closest?.(INTERACTIVE));
      gsap.to(node, {
        scale: active ? 1.8 : 1,
        borderColor: active ? "var(--accent)" : "var(--ink)",
        duration: 0.25,
        ease: "power2.out",
      });
    }

    function onLeave() {
      visible = false;
      gsap.to(node, { autoAlpha: 0, duration: 0.2 });
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      document.removeEventListener("pointerleave", onLeave);
      gsap.killTweensOf(node);
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[90] hidden size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 opacity-0 mix-blend-difference lg:block"
      style={{ borderColor: "var(--ink)" }}
    />
  );
}
