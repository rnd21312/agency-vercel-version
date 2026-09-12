"use client";

import { useEffect, useRef } from "react";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Interactive line field.
 *
 * A first-party stand-in for the Framer "Interaction Lines" module: that one is
 * served from framer.com, which returns 403 in this region, needs Framer's own
 * runtime, and would require opening `script-src` to a third-party CDN. This
 * does the same job with no network dependency.
 *
 * A field of short segments each rotate to point away from the pointer, with
 * the effect falling off over `RADIUS`, so the cursor pushes a visible wake
 * through the grid. Drawn to a canvas rather than composited from DOM nodes:
 * a few hundred rotating elements is a layout-and-paint problem, a few hundred
 * strokes on one canvas is not.
 */

const SPACING = 46;
const RADIUS = 260;
const LENGTH = 13;

export function InteractionLines({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    // Pointer target and the eased value that actually gets drawn, so a fast
    // flick glides through the field instead of teleporting.
    const target = { x: -9999, y: -9999 };
    const eased = { x: -9999, y: -9999 };

    let width = 0;
    let height = 0;
    let frame = 0;
    let ink = "255, 255, 255";

    function measure() {
      const rect = canvas!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Read the theme's ink colour so the field can never introduce a colour
      // that is not in the system.
      const value = getComputedStyle(document.documentElement)
        .getPropertyValue("--ink")
        .trim();
      if (value.startsWith("#") && value.length >= 7) {
        ink = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).join(", ");
      }
    }

    function draw() {
      eased.x += (target.x - eased.x) * 0.08;
      eased.y += (target.y - eased.y) * 0.08;

      context!.clearRect(0, 0, width, height);
      context!.lineCap = "round";

      for (let x = SPACING / 2; x < width; x += SPACING) {
        for (let y = SPACING / 2; y < height; y += SPACING) {
          const dx = x - eased.x;
          const dy = y - eased.y;
          const distance = Math.hypot(dx, dy);

          // Outside the radius the segment rests at its base angle; inside, it
          // turns to face away from the pointer, most strongly at the centre.
          const influence = distance < RADIUS ? 1 - distance / RADIUS : 0;
          const base = ((x + y) / SPACING) * 0.35;
          const angle = influence > 0 ? Math.atan2(dy, dx) : base;
          const blended = base + (angle - base) * influence;

          const length = LENGTH * (0.55 + influence * 0.9);
          const alpha = 0.07 + influence * 0.5;

          context!.strokeStyle = `rgba(${ink}, ${alpha})`;
          context!.lineWidth = 1 + influence;
          context!.beginPath();
          context!.moveTo(x - Math.cos(blended) * length, y - Math.sin(blended) * length);
          context!.lineTo(x + Math.cos(blended) * length, y + Math.sin(blended) * length);
          context!.stroke();
        }
      }
    }

    function loop() {
      draw();
      frame = requestAnimationFrame(loop);
    }

    function onPointer(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      target.x = event.clientX - rect.left;
      target.y = event.clientY - rect.top;
    }

    function onLeave() {
      // Park the influence off-canvas so the field settles back to rest.
      target.x = -9999;
      target.y = -9999;
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    function start() {
      stop();
      measure();
      if (reducedMotion) {
        draw(); // One static frame: the field still reads, nothing moves.
        return;
      }
      frame = requestAnimationFrame(loop);
    }

    function onVisibility() {
      if (document.hidden) stop();
      else start();
    }

    start();
    window.addEventListener("resize", start);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      window.removeEventListener("resize", start);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className ?? ""}`}
    />
  );
}
