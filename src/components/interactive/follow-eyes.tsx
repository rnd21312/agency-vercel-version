"use client";

import { useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * Eyes that follow you.
 *
 * Each pupil takes the angle from its own eye to the pointer and slides that
 * far along it, clamped to the eye's radius less the pupil's - so it never
 * leaves the white - and they blink on a timer.
 *
 * A port of the Framer module rather than an import of it: Framer components
 * pull the `framer` runtime and further modules from framerusercontent.com at
 * import time, and the site's CSP does not load third-party script. The
 * geometry, the clamp and the 200ms blink are the original's.
 *
 * On a touch screen there is no pointer to follow, so the eyes look ahead and
 * only blink. Nothing is broken; they are just not watching anyone.
 */
const BLINK_INTERVAL = 4200;
const BLINK_DURATION = 200;

export function FollowEyes({
  size = 108,
  gap = 22,
  /** How much of the available travel the pupil uses, 0-100. */
  range = 78,
  label,
  className,
}: {
  size?: number;
  gap?: number;
  range?: number;
  /** What these are, for anyone who cannot see them. */
  label: string;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const left = useRef<HTMLSpanElement>(null);
  const right = useRef<HTMLSpanElement>(null);
  const [blinking, setBlinking] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const pupil = Math.round(size * 0.38);
  const travel = ((size - pupil) / 2) * (range / 100);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = window.setInterval(() => {
      setBlinking(true);
      window.setTimeout(() => setBlinking(false), BLINK_DURATION);
    }, BLINK_INTERVAL);
    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const node = host.current;
    if (!node) return;

    /**
     * Written straight to `style.transform`, not through state.
     *
     * Two pupils at sixty frames a second is a hundred and twenty re-renders a
     * second if this goes through React, for two numbers nothing else reads.
     */
    const onMove = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      const centreY = box.top + box.height / 2;

      for (const eye of [left, right]) {
        const element = eye.current;
        if (!element) continue;
        const socket = element.parentElement?.getBoundingClientRect();
        if (!socket) continue;

        const dx = event.clientX - (socket.left + socket.width / 2);
        const dy = event.clientY - centreY;
        const distance = Math.hypot(dx, dy);
        const reach = Math.min(distance, travel);
        const angle = Math.atan2(dy, dx);
        element.style.transform = `translate(${Math.cos(angle) * reach}px, ${
          Math.sin(angle) * reach
        }px)`;
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reducedMotion, travel]);

  return (
    <div
      ref={host}
      className={cn("flex items-center justify-center", className)}
      style={{ gap }}
      role="img"
      aria-label={label}
    >
      {/* Written out twice rather than mapped over an array of refs: reading
          ref objects during render is exactly what the compiler forbids. */}
      <Eye socketRef={left} size={size} pupil={pupil} blinking={blinking} />
      <Eye socketRef={right} size={size} pupil={pupil} blinking={blinking} />
    </div>
  );
}

function Eye({
  socketRef,
  size,
  pupil,
  blinking,
}: {
  socketRef: React.RefObject<HTMLSpanElement | null>;
  size: number;
  pupil: number;
  blinking: boolean;
}) {
  return (
    <span
      className="relative grid place-items-center overflow-hidden rounded-full bg-ink transition-[height] duration-150 ease-out"
      style={{ width: size, height: blinking ? 4 : size }}
    >
      <span
        ref={socketRef}
        className="rounded-full bg-canvas transition-transform duration-150 ease-out"
        style={{ width: pupil, height: pupil }}
      />
    </span>
  );
}
