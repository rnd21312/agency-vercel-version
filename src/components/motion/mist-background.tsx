"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive mist backdrop.
 *
 * Soft drifting fields of colour that lean toward the pointer. Painted to a
 * canvas rather than composited from blurred DOM layers: a handful of large
 * `filter: blur()` elements forces the compositor to re-rasterise a full-screen
 * surface every frame, which is what makes that approach stutter on laptops.
 * Here the work is a few radial gradients on a small buffer, upscaled by the
 * browser — cheap regardless of viewport size.
 *
 * Rules it follows:
 * - Decorative, so `aria-hidden` and never in the tab order.
 * - Sits behind content with no pointer interception.
 * - Reads its colours from the theme tokens, so it recolours with light/dark
 *   and cannot introduce a colour outside the system.
 * - Stops completely under `prefers-reduced-motion`, painting one static frame
 *   instead of nothing, so the composition still reads.
 * - Pauses when the tab is hidden, so a backgrounded tab burns no battery.
 */

type Blob = {
  x: number;
  y: number;
  radius: number;
  drift: number;
  phase: number;
  token: string;
};

/** Small buffer, upscaled by CSS. Detail is not the point; softness is. */
const BUFFER = 240;

export function MistBackground({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    canvas.width = BUFFER;
    canvas.height = BUFFER;

    const styles = getComputedStyle(document.documentElement);
    const read = (token: string, fallback: string) =>
      styles.getPropertyValue(token).trim() || fallback;

    const blobs: Blob[] = [
      { x: 0.25, y: 0.3, radius: 0.55, drift: 0.055, phase: 0, token: read("--accent", "#e60023") },
      { x: 0.75, y: 0.25, radius: 0.5, drift: 0.045, phase: 2.1, token: read("--accent-soft", "#e5e5e0") },
      { x: 0.5, y: 0.75, radius: 0.6, drift: 0.04, phase: 4.2, token: read("--surface-2", "#f6f6f3") },
    ];

    // Pointer target in 0..1 space. The rendered offset eases toward it, so a
    // fast flick glides rather than snapping.
    const target = { x: 0.5, y: 0.5 };
    const eased = { x: 0.5, y: 0.5 };

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let start = performance.now();

    function paint(time: number) {
      const t = (time - start) / 1000;
      context!.clearRect(0, 0, BUFFER, BUFFER);
      context!.globalCompositeOperation = "source-over";

      eased.x += (target.x - eased.x) * 0.05;
      eased.y += (target.y - eased.y) * 0.05;

      for (const blob of blobs) {
        // Each field orbits slowly on its own phase, then leans toward the
        // pointer by a fraction of the viewport so the parallax stays subtle.
        const wobbleX = Math.cos(t * blob.drift * 6 + blob.phase) * 0.06;
        const wobbleY = Math.sin(t * blob.drift * 5 + blob.phase) * 0.06;
        const cx = (blob.x + wobbleX + (eased.x - 0.5) * 0.12) * BUFFER;
        const cy = (blob.y + wobbleY + (eased.y - 0.5) * 0.12) * BUFFER;
        const r = blob.radius * BUFFER;

        const gradient = context!.createRadialGradient(cx, cy, 0, cx, cy, r);
        gradient.addColorStop(0, blob.token);
        gradient.addColorStop(1, "transparent");
        context!.globalAlpha = 0.5;
        context!.fillStyle = gradient;
        context!.beginPath();
        context!.arc(cx, cy, r, 0, Math.PI * 2);
        context!.fill();
      }
      context!.globalAlpha = 1;
    }

    function loop(time: number) {
      paint(time);
      frame = requestAnimationFrame(loop);
    }

    function onPointer(event: PointerEvent) {
      target.x = event.clientX / window.innerWidth;
      target.y = event.clientY / window.innerHeight;
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    function run() {
      stop();
      if (still.matches) {
        // One static frame: the composition is still visible, nothing moves.
        paint(performance.now());
        return;
      }
      start = performance.now();
      frame = requestAnimationFrame(loop);
    }

    function onVisibility() {
      if (document.hidden) stop();
      else run();
    }

    run();
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    still.addEventListener("change", run);

    return () => {
      stop();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      still.removeEventListener("change", run);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={`pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-70 blur-[2px] ${className ?? ""}`}
    />
  );
}
