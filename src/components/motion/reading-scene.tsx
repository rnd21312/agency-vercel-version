"use client";

import type { ReactNode } from "react";

import { ParticleText } from "@/components/motion/particle-text";
import { SceneShell } from "@/components/motion/scene-shell";
import { useStickyScene } from "@/components/motion/use-sticky-scene";

/**
 * A section you read, held still while you read it.
 *
 * The same sticky mechanism as the work and services scenes, scored like a cut
 * in a film: the words come up out of a blur, the thing beside them opens like
 * an iris, the scene holds, and then the stage tips back into the screen and
 * defocuses as the next one arrives over it. The heading gathers out of a cloud
 * of particles on the way in and comes apart on the way out, driven from this
 * timeline rather than from a trigger of its own - inside a sticky panel an
 * element's own box stops moving with the page, so its trigger would fire
 * against a scroll position the reader never sees.
 *
 * `side` puts the interactive element beside the words on a wide screen and
 * under them on a narrow one; `stack` centres the words (starts them from the
 * right in Arabic) and gives the element the full measure underneath. Both collapse to ordinary stacked content under
 * reduced motion, which is why nothing here is positioned by a tween.
 */
const UNIT_IN = 0.7;
const UNIT_HOLD = 0.55;
const UNIT_OUT = 0.6;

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
      const stage = node.querySelector<HTMLElement>("[data-stage]");
      const heading = node.querySelector<HTMLElement>("[data-particle-text]");
      const lines = Array.from(node.querySelectorAll<HTMLElement>("[data-line]"));

      const speak = (name: string) => () => heading?.dispatchEvent(new CustomEvent(name));

      /*
       * The way in: a focus pull. The eyebrow and body come up out of a blur
       * one after the other while the heading gathers out of its particles,
       * and the stage opens like an iris - clipped to a rounded window that
       * widens to the full element as it drops back from the lens.
       */
      if (lines.length > 0) {
        timeline.fromTo(
          lines,
          { y: 48, autoAlpha: 0, filter: "blur(10px)" },
          {
            y: 0,
            autoAlpha: 1,
            filter: "blur(0px)",
            duration: UNIT_IN * 0.6,
            stagger: UNIT_IN * 0.12,
            ease: "power3.out",
          },
          0,
        );
      }
      if (stage) {
        timeline.fromTo(
          stage,
          {
            y: 90,
            scale: 1.12,
            autoAlpha: 0,
            clipPath: "inset(18% 14% 18% 14% round 48px)",
            filter: "blur(14px)",
          },
          {
            y: 0,
            scale: 1,
            autoAlpha: 1,
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            filter: "blur(0px)",
            duration: UNIT_IN * 0.85,
            ease: "power3.out",
          },
          UNIT_IN * 0.2,
        );
      }

      timeline.call(speak("particle-gather"), undefined, UNIT_IN * 0.15);

      /*
       * The way out: the stage tips back into the screen and defocuses, the
       * words lift and blur a beat behind it, and the heading comes apart -
       * the same hand-off as the deck and the services, so the next scene
       * arrives over something receding rather than something gone.
       */
      const leaves = UNIT_IN + UNIT_HOLD;
      timeline.call(speak("particle-dissolve"), undefined, leaves + UNIT_OUT * 0.1);
      if (stage) {
        timeline.to(
          stage,
          {
            y: -70,
            scale: 0.86,
            rotationX: 18,
            transformPerspective: 1000,
            transformOrigin: "50% 100%",
            autoAlpha: 0,
            filter: "blur(12px)",
            duration: UNIT_OUT * 0.75,
            ease: "power2.in",
          },
          leaves,
        );
      }
      if (lines.length > 0) {
        timeline.to(
          lines,
          {
            y: -46,
            autoAlpha: 0,
            filter: "blur(10px)",
            duration: UNIT_OUT * 0.6,
            stagger: UNIT_OUT * 0.08,
            ease: "power2.in",
          },
          leaves + UNIT_OUT * 0.2,
        );
      }
    },
  });

  return (
    <SceneShell track={track} panel={panel}>
      {layout === "side" ? (
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <Words eyebrow={eyebrow} title={title} body={body} />
          <div data-stage className="min-w-0">
            {children}
          </div>
        </div>
      ) : (
        // Centred in English; in Arabic everything starts from the right edge.
        <div className="flex flex-col items-center gap-8 text-center rtl:items-start rtl:text-right">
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
    <div className={centred ? "mx-auto max-w-[46rem] rtl:mx-0" : "max-w-[46rem]"}>
      <p data-line className="eyebrow text-accent">
        {eyebrow}
      </p>
      <ParticleText
        driven
        as="h2"
        className={`section-title mt-3 max-w-[18ch] text-balance ${centred ? "mx-auto rtl:mx-0" : ""}`}
      >
        {title}
      </ParticleText>
      <p
        data-line
        className={`prose-body mt-5 max-w-[52ch] text-base leading-relaxed text-muted sm:text-lg ${
          centred ? "mx-auto rtl:mx-0" : ""
        }`}
      >
        {body}
      </p>
    </div>
  );
}
