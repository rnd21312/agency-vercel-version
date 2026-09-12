"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * A section that holds still while the reader scrolls through its story.
 *
 * The mechanism is a tall track with a `position: sticky` panel inside it. The
 * track's height is the scroll budget; the panel is one viewport tall and the
 * browser holds it there. ScrollTrigger does nothing but read how far through
 * the track the reader is, and scrubs a timeline with it.
 *
 * **Not a ScrollTrigger pin.** A pin holds a section by translating it every
 * frame to cancel the scroll, and under a scrubbed timeline that correction is
 * always a frame or two behind - the whole section visibly shakes. Native
 * sticky is held by the compositor, so there is nothing to correct. It is also
 * immune to the transform the route transition leaves on every page wrapper,
 * which breaks `position: fixed` pinning outright.
 *
 * The caller supplies `build`, which receives the timeline and returns nothing.
 * Everything it creates runs inside a `gsap.context()` scoped to the panel, so
 * one `revert()` on unmount undoes all of it.
 *
 * Under reduced motion the hook does nothing at all: no track height, no
 * timeline, no sticky scroll. The section renders as ordinary stacked content,
 * which is why every scene below must be composed to read correctly with no
 * animation applied.
 */
export function useStickyScene({
  /** Viewport heights of scroll the scene is worth, beyond the panel itself. */
  units,
  /** How far the timeline lags the scroll. Higher is smoother and looser. */
  scrub = 0.5,
  build,
}: {
  units: number;
  scrub?: number;
  build: (timeline: gsap.core.Timeline, panel: HTMLElement) => void;
}): { track: RefObject<HTMLDivElement | null>; panel: RefObject<HTMLDivElement | null> } {
  const track = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  // `build` is redefined on every render; a ref keeps it out of the dependency
  // list so the scene is not torn down and rebuilt on an unrelated re-render.
  // Written in an effect rather than during render: a ref mutated while
  // rendering is not safe under concurrent rendering, and React lints for it.
  const latestBuild = useRef(build);
  useEffect(() => {
    latestBuild.current = build;
  });

  useEffect(() => {
    const trackNode = track.current;
    const panelNode = panel.current;
    if (!trackNode || !panelNode || reducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);

    /*
     * The track's height is the scene's scroll budget.
     *
     * It has to be applied twice, and both are load-bearing. `onRefreshInit`
     * covers later refreshes - a rotated phone, a resized window - but it does
     * NOT run for the refresh ScrollTrigger performs while it is being created,
     * so on its own the track keeps its natural one-viewport height and the
     * whole scene plays out in no scroll distance at all. Setting it here first
     * is what makes the scene exist on the first paint.
     */
    const sizeTrack = () => {
      trackNode.style.height = `${window.innerHeight * (1 + units)}px`;
    };
    sizeTrack();

    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: trackNode,
          start: "top top",
          // The track ends exactly where the sticky panel stops sticking.
          end: "bottom bottom",
          scrub,
          invalidateOnRefresh: true,
          onRefreshInit: sizeTrack,
        },
      });

      latestBuild.current(timeline, panelNode);
    }, panelNode);

    return () => {
      context.revert();
      trackNode.style.height = "";
    };
  }, [reducedMotion, scrub, units]);

  return { track, panel };
}
