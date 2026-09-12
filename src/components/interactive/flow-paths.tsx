"use client";

import { useEffect, useRef, useState } from "react";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * One source, several destinations, and something travelling between them.
 *
 * Each destination gets a cubic bezier out of the source, and a second copy of
 * the same path carries a short dash that runs along it - a shimmer, the way the
 * Framer module names it. Offsetting a dash is a stroke property, so the whole
 * effect is one animated number per path and no layout at all.
 *
 * Ported, not imported: the module needs the Framer runtime, and the CSP does
 * not load third-party script. The curve construction and the dash travel are
 * the original's.
 *
 * The labels are real text in the SVG, so the diagram reads as a list of steps
 * to a screen reader instead of as a picture of one.
 */
const WIDTH = 980;
const SPACING = 72;
const SHIMMER = 16;

export function FlowPaths({
  source,
  steps,
  /** Seconds for one pass along a path. */
  duration = 3.4,
  curvature = 1,
  /** Arabic reads right to left, and so should the flow. */
  dir = "ltr",
  className,
}: {
  source: string;
  steps: string[];
  duration?: number;
  curvature?: number;
  dir?: "ltr" | "rtl";
  className?: string;
}) {
  const rtl = dir === "rtl";
  const reducedMotion = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);
  const host = useRef<SVGSVGElement>(null);

  /** Off-screen it draws nothing: no timer runs for a diagram nobody is on. */
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Tight enough that four steps and the scene's own words share one viewport.
  const height = 110 + steps.length * 62;
  const centreY = height / 2;
  /**
   * The source sits on the reading edge and the steps run away from it, so in
   * Arabic the whole diagram is mirrored rather than translated - a flow that
   * still runs left to right on a right-to-left page reads backwards.
   */
  const startX = rtl ? WIDTH - 150 : 150;
  // Half the box: everything past it is label, and SVG text does not wrap.
  const endX = rtl ? WIDTH - 470 : 470;
  const spread = ((steps.length - 1) * SPACING) / 2;

  const path = (index: number) => {
    const offset = index * SPACING - spread;
    const c1x = startX + 120 * curvature;
    const c1y = centreY + offset * 0.2 * curvature;
    const c2x = endX - 150 * curvature;
    const c2y = centreY + offset * 0.8 * curvature;
    return `M ${startX},${centreY} C ${c1x},${c1y} ${c2x},${c2y} ${endX},${centreY + offset}`;
  };

  return (
    // Capped at its own width: scaled past 1:1 the labels grow with the box and
    // the diagram turns into a poster.
    <div className={cn("mx-auto w-full max-w-[980px]", className)}>
      {/*
        A phone gets the list, not the diagram.

        The whole drawing scales with the box, so at 390px the labels would be
        five pixels tall. The steps are the content; the curves are a way of
        showing that they come from one brief, and that idea survives a numbered
        list with a rule down the side.
      */}
      <ol className="relative flex flex-col gap-4 border-s border-line ps-6 sm:hidden">
        {steps.map((step, index) => (
          <li key={step} className="relative">
            <span
              aria-hidden
              className="absolute -start-[1.6rem] top-2 size-2 rounded-full bg-accent"
            />
            <span className="text-base font-semibold">{step}</span>
            <span className="mt-1 block text-xs text-muted">
              {source} · {index + 1}
            </span>
          </li>
        ))}
      </ol>

      <svg
        ref={host}
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="hidden h-auto max-h-[46svh] w-full overflow-visible sm:block"
        role="list"
        aria-label={source}
      >
        <title>{source}</title>

        {steps.map((step, index) => (
          <g key={step} role="listitem">
            <path
              d={path(index)}
              fill="none"
              stroke="var(--line)"
              strokeWidth={1.5}
              strokeLinecap="round"
            />
            {/* The travelling light. One dash, one gap the length of the path,
                and an offset that runs the dash from one end to the other. */}
            <path
              d={path(index)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeDasharray={`${SHIMMER} 2000`}
              className={visible && !reducedMotion ? "flow-shimmer" : undefined}
              style={{
                animationDuration: `${duration}s`,
                animationDelay: `${index * (duration / steps.length)}s`,
                opacity: visible && !reducedMotion ? 1 : 0,
              }}
            />
            <text
              x={rtl ? endX - 22 : endX + 22}
              y={centreY + index * SPACING - spread}
              textAnchor={rtl ? "end" : "start"}
              dominantBaseline="middle"
              className="fill-[var(--ink)] text-[15px] font-semibold"
            >
              {step}
            </text>
          </g>
        ))}

        <circle cx={startX} cy={centreY} r={9} fill="var(--accent)" />
        <circle cx={startX} cy={centreY} r={20} fill="none" stroke="var(--accent)" opacity={0.35} />
        <text
          x={rtl ? startX + 30 : startX - 30}
          y={centreY}
          textAnchor={rtl ? "start" : "end"}
          dominantBaseline="middle"
          className="fill-[var(--muted)] text-[13px] font-semibold tracking-[.08em] uppercase"
        >
          {source}
        </text>
      </svg>
    </div>
  );
}
