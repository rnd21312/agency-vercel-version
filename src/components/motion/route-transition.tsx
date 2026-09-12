"use client";

import { motion, useReducedMotion } from "motion/react";

/**
 * Route transition.
 *
 * This is Motion's lane in the animation stack, and the one job GSAP is
 * genuinely awkward at: animating React subtrees as they mount and unmount.
 * GSAP owns scroll (ScrollTrigger), Three.js owns the 3D, anime.js owns
 * discrete UI micro-interactions - see `docs/MOTION.md`.
 *
 * Rendered from `template.tsx` rather than `layout.tsx`, because App Router
 * remounts a template on every navigation and reuses a layout. A layout would
 * animate exactly once, on first load.
 *
 * The movement is deliberately small: 8px and a fade. A page transition that
 * announces itself gets tiring by the third click.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();

  /*
   * `initial` must not depend on `reducedMotion`.
   *
   * `useReducedMotion` resolves to false on the server, so branching here
   * rendered `opacity: 0` in the HTML and `opacity: 1` after hydration - a
   * mismatch React has to repair by re-rendering the subtree. Only the
   * transition varies now; the markup is identical either way.
   *
   * It also animates position only, never opacity. An entrance that starts at
   * `opacity: 0` leaves the whole page invisible if the script never runs;
   * starting 8px low degrades to content that is merely 8px low.
   */
  return (
    <motion.div
      initial={{ y: 8 }}
      animate={{ y: 0 }}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.4, ease: [0.2, 0.7, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
