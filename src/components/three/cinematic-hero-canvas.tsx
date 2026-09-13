"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { LiquidLoader } from "@/components/ui/liquid-loader";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { PHASE, span } from "./hero-phases";

// Three.js is client-only (touches WebGL/`window` at import time), so it is
// excluded from the server render entirely rather than hydrated.
//
// If the chunk itself fails to arrive there is no scene to report ready, and
// the loader below has no timer - so the failure reports ready instead of
// leaving the page covered for good.
const CinematicScene = dynamic(
  () =>
    import("./cinematic-scene")
      .then((mod) => mod.CinematicScene)
      .catch((error) => {
        console.warn("CinematicScene: failed to load the scene chunk", error);
        return function SceneUnavailable({ onReady }: { onReady?: () => void }) {
          useEffect(() => onReady?.(), [onReady]);
          return null;
        };
      }),
  { ssr: false },
);

/**
 * The hero stage.
 *
 * Owns the whole opening scene: the WebGL layers, the copy that rises from
 * behind the range, the loader that covers the wait for ~14MB of model, and
 * the fall to black that hands off to the next section.
 *
 * **Pinning is CSS `position: sticky`, not `ScrollTrigger.pin`.** The previous
 * hero pinned nothing at all because pinning it produced compositor artifacts
 * in Chromium; the cost was that scrolling back up left the scene in a state
 * it could not recover from, because two separate scrubbed timelines were
 * writing the same transforms from opposite directions. Sticky is native,
 * perfectly symmetric on the way back up, and costs one declaration. The only
 * thing ScrollTrigger does here is report a number.
 *
 * That number is written to a ref rather than state, so scrolling never
 * re-renders: `useFrame` inside the scene reads the ref every frame, and the
 * two DOM layers that also follow it are written directly in `onUpdate`.
 *
 * The copy sits *underneath* the canvas in the stacking order on purpose. The
 * canvas has an alpha buffer, so sky is transparent and rock is not - which
 * means the range genuinely occludes the headline as it rises out from behind
 * the summit, instead of the effect being faked with a gradient mask.
 */
export function CinematicHeroCanvas({
  sectionId,
  loadingLabel,
  children,
}: {
  sectionId: string;
  /** Localised label for the model loader. */
  loadingLabel: string;
  /** The hero copy. Rendered behind the canvas so the range can occlude it. */
  children: React.ReactNode;
}) {
  const progress = useRef(0);
  const copy = useRef<HTMLDivElement>(null);
  /** Scroll lift and world-anchor offset, written by two different loops. */
  const copyShift = useRef({ scroll: 0, x: 0, y: 0 });
  const copyInner = useRef<HTMLDivElement>(null);
  const fade = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLDivElement>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const pageReady = usePageLoaded();
  /**
   * The whole page, not just the scene: both models drawn (see `mountain.tsx`
   * and `blackhole.tsx`), and the document's own load - images, stylesheets -
   * and its webfonts finished. No timer. The loader is the promise that what is
   * under it is complete, and a timer is exactly how it used to lift early.
   */
  const ready = modelsReady && pageReady;
  const reducedMotion = usePrefersReducedMotion();

  const onReady = useCallback(() => setModelsReady(true), []);
  const parallaxHome = useRef<{ x: number | null; y: number | null }>({ x: null, y: null });

  useEffect(() => {
    const node = copyInner.current;
    if (!node || reducedMotion) return;
    // Armed, not hidden in the markup: the hiding rule keys off this attribute,
    // so a reader with no JavaScript - or with reduced motion - gets the
    // headline at its resting place instead of an empty stage.
    node.dataset.heroIntro = "armed";
  }, [reducedMotion]);

  /**
   * The opening. Nothing moves until the models are on screen, because a
   * headline that has finished rising before the range has even appeared has
   * risen from behind nothing.
   *
   * A CSS keyframe on the inner element rather than a tween, while the scroll
   * writes the outer one. Two independent writers on two separate elements is
   * what keeps this reversible: the collision between two scrubbed timelines
   * writing the same transform is what used to leave the hero wrecked after
   * scrolling back up.
   */
  useEffect(() => {
    const node = copyInner.current;
    if (!node || reducedMotion || !ready) return;
    node.dataset.heroIntro = "run";
  }, [ready, reducedMotion]);

  /**
   * The copy's transform has two writers - the scroll and the scene's camera -
   * so both go through here rather than each setting `transform` and wiping the
   * other out.
   */
  const writeCopyTransform = useCallback(() => {
    const node = copy.current;
    if (!node) return;
    const { scroll, x, y } = copyShift.current;
    node.style.transform = `translate3d(${x}px, ${scroll + y}px, 0)`;
  }, []);

  /**
   * The headline hangs at a point in the world, not on the lens. The scene
   * projects that point every frame and reports where it landed; the copy is
   * offset by how far it has moved from where it started, so looking around
   * moves it exactly as much as it moves the range behind it.
   */
  const onParallax = useCallback(
    (x: number, y: number) => {
      const home = parallaxHome.current;
      if (home.x === null) {
        home.x = x;
        home.y = y;
        return;
      }
      copyShift.current.x = x - home.x;
      copyShift.current.y = y - (home.y ?? 0);
      writeCopyTransform();
    },
    [writeCopyTransform],
  );

  /** One scrubbed trigger, one number, three consumers. */
  useEffect(() => {
    if (reducedMotion) return;

    gsap.registerPlugin(ScrollTrigger);
    const section = document.getElementById(sectionId);
    if (!section) return;

    const apply = (value: number) => {
      progress.current = value;

      const copyNode = copy.current;
      if (copyNode) {
        // Out well before the disc reaches the headline's line.
        const out = span(value, 0, PHASE.copyOut);
        copyNode.style.opacity = String(1 - out);
        copyShift.current.scroll = -out * 90;
        writeCopyTransform();
      }

      const skyNode = sky.current;
      if (skyNode) {
        // The galaxy drains away with the range, so the held beat before the
        // dive plays out on nothing but stars and the disc.
        skyNode.style.opacity = String(1 - span(value, PHASE.holdEnd, PHASE.mountainOut));
      }

      const fadeNode = fade.current;
      if (fadeNode) {
        // The last stretch of the dive: the core swallows the frame, so the
        // next section starts on black rather than on a half-lit disc.
        fadeNode.style.opacity = String(span(value, 0.87, PHASE.diveEnd));
      }
    };

    const trigger = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      // Smoothed, not raw. A flick on a phone reports one big jump; with a raw
      // scrub the hero skips from the range to the dive in a single frame.
      scrub: 0.6,
      onUpdate: (self) => apply(self.progress),
      // Fires on load and on every resize-driven recalculation, so a reader
      // who lands mid-hero (a refresh, a back navigation) gets the right frame
      // instead of the opening one.
      onRefresh: (self) => apply(self.progress),
    });

    return () => {
      trigger.kill();
      apply(0);
    };
  }, [sectionId, reducedMotion, writeCopyTransform]);

  return (
    <div className="hero-stage-viewport sticky top-0 h-[100svh] overflow-hidden">
      {/* Layer 0: the night sky. A CSS wash rather than more geometry: it is a
          flat backdrop, and the stars themselves are already points in the
          scene above. */}
      <div ref={sky} aria-hidden className="hero-sky pointer-events-none absolute inset-0 z-0" />

      {/* Layer 1: the copy, behind the canvas so the range occludes it. */}
      <div
        ref={copy}
        data-hero-copy
        // Sat above the optical centre: the ridge crosses the lower half of the
        // frame, and copy centred on the viewport lands on rock. Enough lift to
        // keep the standfirst off the snow without pushing the headline into
        // the nav.
        // `pr` is physical on purpose, not `pe`: the ridge rises on the right of
        // the shot in both reading directions, because the scene does not mirror.
        className="absolute inset-0 z-10 flex items-center justify-center px-gutter pb-[42svh] pr-[7%]"
      >
        <div ref={copyInner} className="w-full max-w-[1400px]">
          {children}
        </div>
      </div>

      {/* Layer 2: the scene. Transparent everywhere it draws nothing. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        <CinematicScene
          progressRef={progress}
          still={reducedMotion}
          onReady={onReady}
          onParallax={reducedMotion ? undefined : onParallax}
        />
      </div>

      {/* Layer 3: the fall to black. */}
      <div
        ref={fade}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-30 bg-canvas opacity-0"
      />

      {/* Layer 4: the wait. Only JavaScript can ever lift it, so without
          JavaScript it never shows and the page reads as an ordinary one. */}
      <noscript>
        <style>
          {".hero-loader{display:none!important}.pin-header,[data-bottom-nav]{visibility:visible!important}"}
        </style>
      </noscript>
      <ModelLoader label={loadingLabel} done={ready} />
    </div>
  );
}

/**
 * True once the document has fired `load` and its webfonts are in.
 *
 * Read in an effect, not during render: the server has no document, and the
 * loader is server-rendered so it covers the page from the very first paint.
 */
function usePageLoaded() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const finish = () => {
      const fonts = document.fonts?.ready ?? Promise.resolve();
      fonts.then(() => !cancelled && setLoaded(true)).catch(() => !cancelled && setLoaded(true));
    };
    if (document.readyState === "complete") finish();
    else window.addEventListener("load", finish, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", finish);
    };
  }, []);
  return loaded;
}

/**
 * The loading screen.
 *
 * Full screen and above everything - the header and the bottom bar included -
 * and the page does not scroll under it, because a reader who can scroll past a
 * loader has been shown a page that is not ready. It stays until the whole page
 * is: both models downloaded, uploaded to the GPU and drawn, and the document
 * loaded. A model that fails to load counts as done - a loader that can only be
 * dismissed by success is a permanently blocked page - but a slow one does not.
 *
 * Portalled to the theme root once mounted. Rendered in place it sits inside the
 * page's own stacking contexts (the section wrapper, the route transition), and
 * no z-index gets it above the header from in there. Before hydration there is
 * no portal, so the server renders it in place and `data-inline` hides the site
 * chrome instead (`08-motion-interactions.css`): full screen from the first
 * paint either way. It fades out rather than cutting, and leaves the tree.
 *
 * Deliberately not a percentage. The two loaders report progress against
 * separate totals that grow as each glTF discovers its own files, so any number
 * shown here would be a number that jumps backwards.
 */
const noSubscribe = () => () => {};

function ModelLoader({ label, done }: { label: string; done: boolean }) {
  const [gone, setGone] = useState(false);
  // The server says "not mounted", the browser says "mounted": hydration uses
  // the server's answer, then re-renders into the portal.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const host = mounted ? document.querySelector<HTMLElement>(".pin-theme") : null;

  useEffect(() => {
    if (done) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [done]);

  useEffect(() => {
    if (!done) return;
    // Outlasts the CSS fade below, so the node is removed after it is invisible.
    const timer = window.setTimeout(() => setGone(true), 700);
    return () => window.clearTimeout(timer);
  }, [done]);

  if (gone) return null;

  const screen = (
    <div
      className={`hero-loader inset-0 grid place-items-center bg-canvas ${
        host ? "fixed z-[100]" : "absolute z-40"
      }`}
      data-inline={host ? undefined : "true"}
      data-done={done ? "true" : undefined}
      role="status"
      aria-live="polite"
      aria-busy={!done}
    >
      {/* One grid cell, both layers stacked in it: the ring is the thing being
          centred, and a column with a caption under it centres the pair - which
          puts the ring above the middle of the screen. */}
      <span className="col-start-1 row-start-1">
        <LiquidLoader size={200} label={label} />
      </span>
      {/* Offset from the same grid cell, so the ring stays on the middle of the
          screen and the caption sits clear of its 100px radius. */}
      <p className="eyebrow col-start-1 row-start-1 mt-[280px] text-muted">{label}</p>
    </div>
  );

  return host ? createPortal(screen, host) : screen;
}
