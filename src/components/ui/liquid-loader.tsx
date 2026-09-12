"use client";

import { useEffect, useId, useRef } from "react";

import { cn } from "@/lib/utils";

/**
 * The loader.
 *
 * A single liquid stroke that writes itself around a ring, morphing between
 * three closed paths while an animated gradient runs along it, with a blurred
 * copy underneath for the glow and a gooey filter to keep the strokes reading
 * as one body of fluid rather than crossing lines.
 *
 * Ported from the Framer module rather than loaded from it: that component
 * imports the `framer` runtime and fetches further modules from
 * framerusercontent.com at import time, neither of which is available here -
 * the runtime only exists inside Framer, and the site's CSP does not load
 * third-party script. The paths, the dash arrays, the timings and the magnetic
 * follow below are the original's numbers.
 *
 * The one deliberate departure is the aura: the original paints a three-octave
 * fbm noise field in WebGL behind the ring. At loader sizes that is a whole GL
 * context for a soft blob, and this page already has one for the hero, so it is
 * a blurred radial gradient here.
 */

/** The three states the stroke morphs between. */
const PATH_A =
  "m 164,100 c 0,-35.346224 -28.65378,-64 -64,-64 -35.346224,0 -64,28.653776 -64,64 0,35.34622 28.653776,64 64,64 35.34622,0 64,-26.21502 64,-64 0,-37.784981 -26.92058,-64 -64,-64 -37.079421,0 -65.267479,26.922736 -64,64 1.267479,37.07726 26.703171,65.05317 64,64 37.29683,-1.05317 64,-64 64,-64";
const PATH_B =
  "m 162,96 c 2,-33 -24,-62 -60,-66 -39,-4 -67,25 -68,62 -1,38 27,69 65,68 34,-1 66,-22 66,-61 0,-35 -23,-65 -62,-66 -36,-1 -69,24 -68,65 1,39 29,64 65,65 39,1 62,-67 62,-67";
const PATH_C =
  "m 166,104 c -2,-38 -31,-66 -68,-64 -33,2 -62,29 -61,64 1,38 30,63 66,62 39,-1 61,-30 60,-66 -1,-40 -30,-62 -66,-61 -38,1 -63,28 -62,64 1,35 26,64 66,63 36,-1 65,-62 65,-62";

/**
 * "Liquid" shape. The dash and speed are the module's "Calm" preset tightened:
 * at 26 seconds for a full pass the stroke crawls, and a loader that appears
 * not to be moving is worse than no loader. 9 seconds reads as travelling
 * without turning into a spinner.
 */
const MAIN_DASH = "120 820";
const CIRCLE_DASH = "18 46";
const SPEED = 9;
const GOO_BLUR = 6;
const GOO_CONTRAST = 18;
const GOO_ALPHA = -8;
/** How hard the ring leans toward the pointer. */
const MAGNET = 0.16;

export function LiquidLoader({
  size = 220,
  strokeWidth = 22,
  label,
  className,
}: {
  size?: number;
  strokeWidth?: number;
  /** Announced to screen readers; the ring itself is decorative. */
  label?: string;
  className?: string;
}) {
  const raw = useId();
  const id = raw.replace(/:/g, "");
  const root = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);

  /**
   * The magnetic follow.
   *
   * Written straight to `style.transform` on a rAF rather than through state:
   * the ring is on screen precisely when the page is busy, and a loader that
   * re-renders sixty times a second is competing with the work it is covering.
   */
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const current = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    let frame = 0;

    const onMove = (event: PointerEvent) => {
      const box = node.getBoundingClientRect();
      target.x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / (box.width / 2)));
      target.y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / (box.height / 2)));
    };

    const tick = () => {
      current.x += (target.x - current.x) * 0.08;
      current.y += (target.y - current.y) * 0.08;
      const x = current.x * MAGNET;
      const y = current.y * MAGNET;
      if (main.current) main.current.style.transform = `translate(${x * 10}px, ${y * 10}px)`;
      if (glow.current) glow.current.style.transform = `translate(${x * 7}px, ${y * 7}px)`;
      frame = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  /**
   * `inset-0`, not `left-1/2 top-1/2 -translate-1/2`.
   *
   * Tailwind v4 centres with the CSS `translate` property, which composes with
   * `transform` rather than being overwritten by it - so the magnetic follow
   * below, which writes `transform`, shifted every layer by another half of its
   * own width. Each layer is already exactly the size of the root, so filling it
   * centres them and leaves `transform` free for the follow.
   */
  const layer = "absolute inset-0 pointer-events-none";

  return (
    <div
      ref={root}
      className={cn("relative isolate", className)}
      style={{ width: size, height: size }}
      role={label ? "status" : undefined}
      aria-live={label ? "polite" : undefined}
    >
      <style>{`
        @keyframes liquid-dash-${id} { from { stroke-dashoffset: 0 } to { stroke-dashoffset: -403px } }
        @keyframes liquid-pulse-${id} {
          0%, 100% { transform: scale(1); opacity: 1 }
          50% { transform: scale(1.012); opacity: .94 }
        }
        @media (prefers-reduced-motion: reduce) {
          #liquid-${id} * { animation: none !important }
        }
      `}</style>

      {/* The aura. */}
      <div
        aria-hidden
        className={layer}
        style={{
          background: `radial-gradient(circle at 50% 50%, var(--loader-b) 0%, transparent 62%)`,
          filter: `blur(${Math.round(size * 0.16)}px)`,
          opacity: 0.42,
        }}
      />

      <svg width="0" height="0" className="absolute" aria-hidden>
        <defs>
          <filter id={`goo-${id}`}>
            <feGaussianBlur in="SourceGraphic" stdDeviation={GOO_BLUR} result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values={`1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${GOO_CONTRAST} ${GOO_ALPHA}`}
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
          <linearGradient
            id={`grad-${id}`}
            x1="24"
            y1="24"
            x2="176"
            y2="176"
            gradientUnits="userSpaceOnUse"
          >
            <animate attributeName="x1" values="24;170;48;24" dur={`${SPEED * 1.45}s`} repeatCount="indefinite" />
            <animate attributeName="y1" values="24;70;170;24" dur={`${SPEED * 1.45}s`} repeatCount="indefinite" />
            <animate attributeName="x2" values="176;30;150;176" dur={`${SPEED * 1.45}s`} repeatCount="indefinite" />
            <animate attributeName="y2" values="176;150;30;176" dur={`${SPEED * 1.45}s`} repeatCount="indefinite" />
            <stop offset="0%" stopColor="var(--loader-a)" />
            <stop offset="52%" stopColor="var(--loader-b)" />
            <stop offset="100%" stopColor="var(--loader-c)" />
          </linearGradient>
        </defs>
      </svg>

      <div id={`liquid-${id}`} className="contents">
        {/* Glow: the same ring, blurred, underneath. */}
        <div ref={glow} aria-hidden className={layer} style={{ opacity: 0.28 }}>
          <Ring id={id} size={size} strokeWidth={strokeWidth} style={{ filter: "blur(16px)" }} />
        </div>

        <div ref={main} aria-hidden className={layer}>
          <Ring
            id={id}
            size={size}
            strokeWidth={strokeWidth}
            style={{
              filter: `url(#goo-${id}) drop-shadow(0 0 ${Math.round(size * 0.08)}px var(--loader-glow))`,
            }}
          />
        </div>
      </div>

      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  );
}

function Ring({
  id,
  size,
  strokeWidth,
  style,
}: {
  id: string;
  size: number;
  strokeWidth: number;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      style={{ overflow: "visible", pointerEvents: "none", ...style }}
      aria-hidden
    >
      <g
        style={{
          transformOrigin: "100px 100px",
          animation: `liquid-pulse-${id} ${SPEED * 1.1}s infinite ease-in-out`,
        }}
      >
        <path
          d={PATH_A}
          fill="none"
          stroke={`url(#grad-${id})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={MAIN_DASH}
          style={{ animation: `liquid-dash-${id} ${SPEED}s infinite linear` }}
        >
          <animate
            attributeName="d"
            values={`${PATH_A};${PATH_B};${PATH_C};${PATH_A}`}
            dur={`${SPEED * 1.8}s`}
            repeatCount="indefinite"
          />
        </path>
        <circle
          cx="100"
          cy="100"
          r="64"
          fill="none"
          stroke={`url(#grad-${id})`}
          strokeWidth={Math.max(1, strokeWidth * 0.9)}
          strokeLinecap="round"
          strokeDasharray={CIRCLE_DASH}
          opacity={0.78}
          style={{ animation: `liquid-dash-${id} ${SPEED * 1.22}s infinite linear` }}
        />
      </g>
    </svg>
  );
}
