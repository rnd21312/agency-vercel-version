"use client";

import Link from "next/link";

import { MediaCard } from "@/components/cards/media-card";
import { ParticleText } from "@/components/motion/particle-text";
import { SceneShell } from "@/components/motion/scene-shell";
import { useStickyScene } from "@/components/motion/use-sticky-scene";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export type DeckCard = {
  id: string;
  /** Already localised and complete: this component never builds a URL. */
  href: string;
  title: string;
  cover: { url: string; alt: string } | null;
  /** The line under the title - client and year, or date and reading time. */
  meta?: string | null;
  kicker?: string | null;
  /** Built on the server: a function cannot cross the server/client boundary. */
  openLabel: string;
};

/** Scroll units: one per card dealt, plus the opening and the hand-off. */
const UNIT_PER_CARD = 0.55;
const UNIT_INTRO = 0.5;
const UNIT_OUTRO = 0.9;

/** Deterministic per-index jitter - no Math.random, so a refresh is stable. */
const jitter = (index: number, seed: number) => {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/**
 * A deck of cards, dealt.
 *
 * The reader arrives to one stack of cards squared up in the middle of the
 * section, slightly turned, as if held in a hand. Scrolling deals them: each
 * card slides out of the stack, flattens, and settles into its place in the
 * grid. When the last one has landed the rule beneath the row draws itself and
 * the archive link arrives, and the whole row leans back and recedes as the
 * section hands over.
 *
 * **The grid does the layout; GSAP only ever animates a delta.** Each card is
 * measured where CSS already put it and animated from the offset that would
 * carry it to the middle of the deck, back to zero. Nothing is taken out of
 * flow, so four columns on a desktop and one on a phone need no separate code
 * path and no breakpoint here - and if the timeline never runs, the cards are
 * already exactly where they belong.
 */
export function DeckScene({
  cards,
  eyebrow,
  heading,
  archiveHref,
  archiveLabel,
}: {
  cards: DeckCard[];
  eyebrow: string;
  heading: string;
  archiveHref: string;
  archiveLabel: string;
}) {
  const reducedMotion = usePrefersReducedMotion();

  const { track, panel } = useStickyScene({
    units: UNIT_INTRO + cards.length * UNIT_PER_CARD + UNIT_OUTRO,
    build: (timeline, node) => {
      const content = node.querySelector<HTMLElement>("[data-scene-content]");
      const headingEl = node.querySelector<HTMLElement>("[data-heading]");
      const particleHeading = node.querySelector<HTMLElement>("[data-particle-text]");
      const rule = node.querySelector<HTMLElement>("[data-rule]");
      const archive = node.querySelector<HTMLElement>("[data-archive]");
      const grid = node.querySelector<HTMLElement>("[data-grid]");
      const items = Array.from(node.querySelectorAll<HTMLElement>("[data-card]"));
      if (!content || !grid || items.length === 0) return;

      const deck = deckOffsets(grid, items);

      // The heading arrives first, on its own, so the deck is not competing
      // with unread type for the reader's attention.
      if (headingEl) {
        timeline.fromTo(
          headingEl,
          { y: 40, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: UNIT_INTRO, ease: "power3.out" },
          0,
        );
      }

      items.forEach((card, index) => {
        const { x, y } = deck[index];
        const turn = (jitter(index, 1) - 0.5) * 10;
        const at = UNIT_INTRO + index * UNIT_PER_CARD;

        timeline.fromTo(
          card,
          {
            x,
            y,
            rotationZ: turn,
            scale: 0.72,
            autoAlpha: index === 0 ? 1 : 0,
            transformOrigin: "50% 50%",
          },
          {
            x: 0,
            y: 0,
            rotationZ: 0,
            scale: 1,
            autoAlpha: 1,
            duration: UNIT_PER_CARD * 1.4,
            ease: "power3.out",
          },
          at,
        );
      });

      /**
       * The heading's own transitions, on the scene's clock.
       *
       * A `.call()` inside a scrubbed timeline fires whenever the playhead
       * crosses it, in either direction, so scrolling back up gathers the words
       * again without a second tween. The heading cannot use a ScrollTrigger of
       * its own: it is sticky, and its box stops moving with the page.
       */
      const speak = (name: string) => () =>
        particleHeading?.dispatchEvent(new CustomEvent(name));

      const landed = UNIT_INTRO + cards.length * UNIT_PER_CARD;

      // The rule draws from the reading edge: a transform origin is physical,
      // so Arabic has to ask for the right-hand end explicitly.
      if (rule) {
        const edge = document.documentElement.dir === "rtl" ? "100% 50%" : "0% 50%";
        timeline.fromTo(
          rule,
          { scaleX: 0, transformOrigin: edge },
          { scaleX: 1, duration: UNIT_OUTRO * 0.4, ease: "power2.out" },
          landed,
        );
      }
      if (archive) {
        timeline.fromTo(
          archive,
          { y: 24, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: UNIT_OUTRO * 0.4, ease: "power3.out" },
          landed + UNIT_OUTRO * 0.15,
        );
      }

      timeline.call(speak("particle-gather"), undefined, UNIT_INTRO * 0.4);
      timeline.call(speak("particle-dissolve"), undefined, landed + UNIT_OUTRO * 0.45);

      // The hand-off: the row leans away rather than sliding off, so the next
      // section arrives over the top of something receding, not something gone.
      //
      // The cards and the footer row, not the whole panel: the heading leaves by
      // coming apart into particles (see `particle-text.tsx`), and fading the
      // container it sits in would play that dissolve behind a fade to nothing.
      timeline.to(
        [grid, rule?.parentElement].filter(Boolean) as HTMLElement[],
        {
          scale: 0.94,
          y: -40,
          autoAlpha: 0,
          filter: "blur(10px)",
          duration: UNIT_OUTRO * 0.45,
          ease: "power2.in",
        },
        landed + UNIT_OUTRO * 0.55,
      );
    },
  });

  return (
    <SceneShell track={track} panel={panel}>
      <div data-heading className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-accent">{eyebrow}</p>
          <ParticleText driven as="h2" className="section-title mt-3 max-w-[20ch] text-balance">
            {heading}
          </ParticleText>
        </div>
      </div>

      {/*
        Two columns on a phone, not one.

        The panel is exactly one viewport tall and clips what does not fit, so a
        single column of four cards is not a "responsive" fallback - it is four
        cards where only the first is visible. Two columns keep the whole hand
        on screen at 320px, which is the only arrangement the scene can honestly
        deal into.
      */}
      <ul data-grid className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {cards.map((card) => (
          <li
            key={card.id}
            data-card
            style={{ willChange: reducedMotion ? undefined : "transform" }}
          >
            <MediaCard
              href={card.href}
              title={card.title}
              cover={card.cover}
              kicker={card.kicker}
              meta={card.meta}
              ariaLabel={card.openLabel}
              sizes="(min-width: 1024px) 22vw, (min-width: 640px) 45vw, 46vw"
            />
          </li>
        ))}
      </ul>

      <div className="mt-10 flex items-center gap-6">
        <span
          data-rule
          aria-hidden
          className="h-px flex-1 bg-line"
          style={{ willChange: reducedMotion ? undefined : "transform" }}
        />
        <Link data-archive href={archiveHref} className="pin-button pin-glass shrink-0">
          {archiveLabel}
        </Link>
      </div>
    </SceneShell>
  );
}

/**
 * How far each card has to travel to sit in the middle of the deck.
 *
 * Measured from where the grid has already placed the cards, so the answer is
 * correct at any column count without knowing what the column count is. The
 * small per-card drift keeps the stack from looking like a single rectangle.
 */
function deckOffsets(grid: HTMLElement, items: HTMLElement[]) {
  const centre = grid.getBoundingClientRect();
  const midX = centre.left + centre.width / 2;
  const midY = centre.top + centre.height / 2;

  return items.map((item, index) => {
    const box = item.getBoundingClientRect();
    return {
      x: midX - (box.left + box.width / 2) + (jitter(index, 2) - 0.5) * 26,
      y: midY - (box.top + box.height / 2) + (jitter(index, 3) - 0.5) * 26,
    };
  });
}
