"use client";

import type { ReactNode } from "react";

import { SceneShell } from "@/components/motion/scene-shell";
import { useStickyScene } from "@/components/motion/use-sticky-scene";

const UNIT_ASSEMBLE = 1.1;
const UNIT_SETTLE = 0.7;

/**
 * The closing scene.
 *
 * The headline assembles rather than appears: its words come in from
 * alternating sides and converge, tracking closing from wide to normal as they
 * meet, so the line reads as being composed in front of the reader. The
 * supporting copy follows, then a rule draws out from the centre and the single
 * action arrives on it.
 *
 * **Nothing exits.** This is the last thing on the page, so there is nothing to
 * hand over to, and an exit tween here defocused the call to action while the
 * reader was still deciding whether to press it. The scene ends composed and
 * stays composed.
 *
 * The words are split on the server-rendered string at render time, not by
 * mutating the DOM afterwards, so the heading is one readable sentence to a
 * screen reader and to a crawler whatever the timeline does.
 */
export function ClosingScene({
  eyebrow,
  title,
  body,
  action,
  backdrop,
}: {
  eyebrow: string;
  title: string;
  body: string;
  action: ReactNode;
  backdrop?: ReactNode;
}) {
  const words = title.split(/\s+/).filter(Boolean);

  const { track, panel } = useStickyScene({
    units: UNIT_ASSEMBLE + UNIT_SETTLE,
    build: (timeline, node) => {
      const eyebrowEl = node.querySelector<HTMLElement>("[data-eyebrow]");
      const wordEls = Array.from(node.querySelectorAll<HTMLElement>("[data-word]"));
      const bodyEl = node.querySelector<HTMLElement>("[data-body]");
      const rules = Array.from(node.querySelectorAll<HTMLElement>("[data-rule]"));
      const actionEl = node.querySelector<HTMLElement>("[data-action]");

      if (eyebrowEl) {
        timeline.fromTo(
          eyebrowEl,
          { autoAlpha: 0, y: 18 },
          { autoAlpha: 1, y: 0, duration: UNIT_ASSEMBLE * 0.25, ease: "power3.out" },
          0,
        );
      }

      wordEls.forEach((word, index) => {
        timeline.fromTo(
          word,
          {
            // Alternating sides, so the line converges on its centre instead of
            // sliding in as a block.
            x: index % 2 === 0 ? -90 : 90,
            autoAlpha: 0,
            letterSpacing: "0.28em",
            filter: "blur(6px)",
          },
          {
            x: 0,
            autoAlpha: 1,
            letterSpacing: "0em",
            filter: "blur(0px)",
            duration: UNIT_ASSEMBLE * 0.7,
            ease: "power3.out",
          },
          UNIT_ASSEMBLE * 0.12 + index * (UNIT_ASSEMBLE * 0.3) / Math.max(1, wordEls.length),
        );
      });

      if (bodyEl) {
        timeline.fromTo(
          bodyEl,
          { autoAlpha: 0, y: 26 },
          { autoAlpha: 1, y: 0, duration: UNIT_SETTLE * 0.5, ease: "power3.out" },
          UNIT_ASSEMBLE * 0.85,
        );
      }
      if (rules.length > 0) {
        timeline.fromTo(
          rules,
          {
            scaleX: 0,
            // Out from the action: both ways in English, leftwards in Arabic,
            // where the action sits at the right-hand end of a single rule.
            transformOrigin: document.documentElement.dir === "rtl" ? "100% 50%" : "50% 50%",
          },
          { scaleX: 1, duration: UNIT_SETTLE * 0.55, ease: "power2.out" },
          UNIT_ASSEMBLE * 0.95,
        );
      }
      if (actionEl) {
        timeline.fromTo(
          actionEl,
          { autoAlpha: 0, y: 22, scale: 0.94 },
          { autoAlpha: 1, y: 0, scale: 1, duration: UNIT_SETTLE * 0.5, ease: "back.out(1.6)" },
          UNIT_ASSEMBLE + UNIT_SETTLE * 0.15,
        );
      }
    },
  });

  return (
    <SceneShell track={track} panel={panel} className="isolate">
      {backdrop}
      {/* Centred in English. In Arabic the whole close starts from the right
          edge - the words, the copy, and the action at the head of its rule. */}
      <div className="relative z-10 text-center rtl:text-right">
        <p data-eyebrow className="eyebrow text-accent">
          {eyebrow}
        </p>
        <h2 className="display mx-auto mt-5 max-w-[16ch] text-balance rtl:mx-0">
          {/* The separating space lives between the spans, not inside them: a
              trailing space inside an inline-block collapses, and the words run
              together the moment a tween sets a transform on them. */}
          {words.map((word, index) => (
            <span key={`${word}-${index}`}>
              <span data-word className="inline-block">
                {word}
              </span>
              {index < words.length - 1 ? " " : null}
            </span>
          ))}
        </h2>
        <p data-body className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted rtl:mx-0">
          {body}
        </p>
        <div className="mx-auto mt-10 flex max-w-md items-center gap-5 rtl:mx-0">
          <span data-rule aria-hidden className="h-px flex-1 bg-line rtl:hidden" />
          <span data-action className="shrink-0">
            {action}
          </span>
          <span data-rule aria-hidden className="h-px flex-1 bg-line" />
        </div>
      </div>
    </SceneShell>
  );
}
