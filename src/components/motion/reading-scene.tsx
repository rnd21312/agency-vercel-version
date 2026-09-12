"use client";

import type { ReactNode } from "react";

import { ParticleText } from "@/components/motion/particle-text";
import { SceneShell } from "@/components/motion/scene-shell";
import { useStickyScene } from "@/components/motion/use-sticky-scene";

/**
 * A section you read, held still while you read it.
 *
 * The same sticky mechanism as the work and services scenes, with a simpler
 * score: the eyebrow and heading arrive, the body follows, the thing beside it
 * rises into place, the scene holds, and then the whole panel leans back and
 * blurs away as the next one arrives over it. The heading gathers out of a cloud
 * of particles on the way in and comes apart on the way out, driven from this
 * timeline rather than from a trigger of its own - inside a sticky panel an
 * element's own box stops moving with the page, so its trigger would fire
 * against a scroll position the reader never sees.
 *
 * `side` puts the interactive element beside the words on a wide screen and
 * under them on a narrow one; `stack` centres the words and gives the element
 * the full measure underneath. Both collapse to ordinary stacked content under
 * reduced motion, which is why nothing here is positioned by a tween.
 */
const UNIT_IN = 0.55;
const UNIT_HOLD = 0.5;
const UNIT_OUT = 0.55;

export function ReadingScene({
  eyebrow,
  title,
  body,
  children,
  layout = "side",
}: {
  eyebrow: string;
  title: string;
  body: string;
  /** The interactive half. */
  children: ReactNode;
  layout?: "side" | "stack";
}) {
  const { track, panel } = useStickyScene({
    units: UNIT_IN + UNIT_HOLD + UNIT_OUT,
    build: (timeline, node) => {
      const content = node.querySelector<HTMLElement>("[data-scene-content]");
      const words = node.querySelector<HTMLElement>("[data-words]");
      const stage = node.querySelector<HTMLElement>("[data-stage]");
      const heading = node.querySelector<HTMLElement>("[data-particle-text]");
      if (!content) return;

      const speak = (name: string) => () => heading?.dispatchEvent(new CustomEvent(name));

      if (words) {
        timeline.fromTo(
          words,
          { y: 44, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: UNIT_IN * 0.8, ease: "power3.out" },
          0,
        );
      }
      if (stage) {
        // A beat behind the words, and from further away: the reader should
        // have the sentence before they have the toy.
        timeline.fromTo(
          stage,
          { y: 70, scale: 0.94, autoAlpha: 0 },
          { y: 0, scale: 1, autoAlpha: 1, duration: UNIT_IN * 0.9, ease: "power3.out" },
          UNIT_IN * 0.25,
        );
      }

      timeline.call(speak("particle-gather"), undefined, UNIT_IN * 0.3);

      const leaves = UNIT_IN + UNIT_HOLD;
      timeline.call(speak("particle-dissolve"), undefined, leaves);
      timeline.to(
        content,
        {
          scale: 0.94,
          y: -46,
          autoAlpha: 0,
          filter: "blur(10px)",
          duration: UNIT_OUT * 0.7,
          ease: "power2.in",
        },
        leaves + UNIT_OUT * 0.25,
      );
    },
  });

  return (
    <SceneShell track={track} panel={panel}>
      {layout === "side" ? (
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <Words eyebrow={eyebrow} title={title} body={body} />
          <div data-stage className="min-w-0">
            {children}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-10 text-center">
          <Words eyebrow={eyebrow} title={title} body={body} centred />
          <div data-stage className="w-full min-w-0">
            {children}
          </div>
        </div>
      )}
    </SceneShell>
  );
}

function Words({
  eyebrow,
  title,
  body,
  centred = false,
}: {
  eyebrow: string;
  title: string;
  body: string;
  centred?: boolean;
}) {
  return (
    <div data-words className={centred ? "mx-auto max-w-[46rem]" : "max-w-[46rem]"}>
      <p className="eyebrow text-accent">{eyebrow}</p>
      <ParticleText
        driven
        as="h2"
        className={`section-title mt-3 max-w-[18ch] text-balance ${centred ? "mx-auto" : ""}`}
      >
        {title}
      </ParticleText>
      <p className="prose-body mt-5 max-w-[52ch] text-base leading-relaxed text-muted sm:text-lg">
        {body}
      </p>
    </div>
  );
}
