"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Scroll behaviour, set once for the whole public site.
 *
 * Three problems this fixes, all of them worst on a phone:
 *
 * 1. **A flick outruns the scene.** Native touch scrolling runs on the
 *    compositor and reports position to JavaScript late and in jumps, so a fast
 *    swipe moves a pinned section's timeline in a few big steps - the animation
 *    is skipped rather than played. `normalizeScroll` moves touch scrolling onto
 *    the same frame loop the animations run on, so position and timeline advance
 *    together at any speed.
 * 2. **The address bar resizes the viewport mid-scroll.** Every `svh` measure
 *    changes, every trigger recalculates, and the page jumps under the reader.
 *    `ignoreMobileResize` keeps the measurements taken on the way in.
 * 3. **Callbacks fire faster than anything can use them.** `limitCallbacks`
 *    holds them to the boundaries they describe.
 *
 * Wheel and pointer are deliberately left alone. The site uses CSS scroll
 * snapping, and taking the wheel away from the browser takes the snap with it.
 *
 * Under reduced motion none of it applies: the scenes are static, so there is no
 * timeline that a fast scroll could outrun.
 */
export function ScrollNormalise() {
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    gsap.registerPlugin(ScrollTrigger);

    ScrollTrigger.config({ ignoreMobileResize: true, limitCallbacks: true });

    const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (!touch) return;

    const normaliser = ScrollTrigger.normalizeScroll({
      type: "touch",
      allowNestedScroll: true,
      // A flick still carries, it just carries through the frame loop. Lower
      // than the default, because a long glide past a pinned scene plays the
      // whole scene at a speed nobody chose.
      momentum: (self: { velocityY: number }) =>
        Math.min(2.4, Math.abs(self.velocityY) / 1000),
    });

    return () => {
      normaliser?.kill();
      ScrollTrigger.normalizeScroll(false);
    };
  }, [reducedMotion]);

  return null;
}
