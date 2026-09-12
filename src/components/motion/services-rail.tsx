"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { ParticleText } from "@/components/motion/particle-text";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

export type RailService = {
  id: string;
  slug: string;
  name: string;
  summary: string | null;
  cover: { url: string; alt: string } | null;
};

/*
 * The scene is measured in units of scroll, not in fractions of a timeline.
 * One unit is one deliberate gesture: a card arriving, a full row leaving, or
 * the final break-up. Timeline positions are therefore the same numbers as the
 * scroll budget below, which is why nothing here needs normalising.
 */
const UNIT_ARRIVE = 1;
const UNIT_CLEAR = 1.2;
const UNIT_SHATTER = 2;
/** Viewport heights of scroll one unit is worth. */
const SCROLL_PER_UNIT = 0.62;

/** Gap between parked cards, in px. Matches the `gap-5` of the static row. */
const SLOT_GAP = 20;
/** Particles per card in the final row, and the ceiling across all of them. */
const PARTICLES_PER_CARD = 34;
const PARTICLES_MAX = 190;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Deterministic per-index jitter - no Math.random, so a refresh is stable. */
const jitter = (index: number, seed: number) => {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
};

/** True when the document reads right to left, so travel must be mirrored. */
const isRtl = () => document.documentElement.dir === "rtl";

type Box = { left: number; top: number; width: number; height: number };
type Particle = { node: HTMLElement; dx: number; dy: number; spin: number; alpha: number };

/**
 * Services, as a row that assembles itself while the section is held in place.
 *
 * The reader arrives to an empty stage. Scrolling does not leave the section:
 * it brings the first card in from the leading edge and parks it at the start
 * of the row. The next scroll parks the next card beside it, and so on until
 * the row is full. Cards never overlap - each one has a slot.
 *
 * When a full row has more services waiting behind it, one more gesture sweeps
 * the whole row out and the next row assembles the same way. When nothing is
 * waiting, the row does not leave: it breaks apart into particles where it
 * stands, and the page moves on to the next section.
 *
 * Direction follows the document, not the viewport - in Arabic the row
 * assembles from the other side.
 *
 * **Layout is switched by the effect, not by CSS.** The server renders an
 * ordinary readable row of cards. Only once motion is confirmed - JavaScript
 * ran and reduced motion is off - are the cards lifted onto the stage. A
 * reduced-motion reader, or a failed trigger, is left with the plain list
 * rather than an empty stage.
 *
 * `autoAlpha`, not `opacity`: a card waiting off-stage must also leave the tab
 * order, or keyboard focus lands on something the reader cannot see.
 */
export function ServicesRail({
  services,
  locale,
  eyebrow,
  heading,
}: {
  services: RailService[];
  locale: string;
  eyebrow: string;
  heading: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLUListElement>(null);
  const debris = useRef<HTMLDivElement>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const node = root.current;
    const headerNode = header.current;
    const stageNode = stage.current;
    const debrisNode = debris.current;
    if (!node || !headerNode || !stageNode || !debrisNode || reducedMotion) return;

    const cards = Array.from(stageNode.querySelectorAll<HTMLElement>("[data-card]"));
    if (cards.length === 0) return;

    gsap.registerPlugin(ScrollTrigger);

    const context = gsap.context(() => {
      const slots = liftCardsOntoStage(stageNode, cards);
      const rows = chunk(cards, slots.length);
      const lastRow = rows[rows.length - 1];
      const particles = spawnParticles(debrisNode, parkedBoxes(lastRow, slots, debrisNode));
      const units = sceneUnits(rows);
      setTrackHeight(node, units);

      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: node,
          start: "top top",
          // The track ends where the sticky viewport stops sticking.
          end: "bottom bottom",
          scrub: 0.5,
          invalidateOnRefresh: true,
          /*
           * Covers later refreshes only - a rotated phone, a resized window.
           * `onRefreshInit` does NOT run for the refresh ScrollTrigger performs
           * as it is created, which is why the track is also sized directly
           * below. Without that first call the track keeps its natural
           * one-viewport height and the whole scene plays out in no scroll
           * distance at all.
           */
          onRefreshInit: () => setTrackHeight(node, units),
        },
      });

      const shatterAt = addAssembly(timeline, rows, slots);
      addShatter(timeline, [headerNode, stageNode], lastRow, particles, shatterAt);

      /*
       * The heading gathers as the scene opens and comes apart with the cards.
       * A `.call()` in a scrubbed timeline fires in both directions, so
       * scrolling back up puts the words together again. It cannot be a
       * ScrollTrigger on the heading: the header is sticky, and its box stops
       * moving with the page.
       */
      const heading = headerNode.querySelector<HTMLElement>("[data-particle-text]");
      const speak = (name: string) => () => heading?.dispatchEvent(new CustomEvent(name));
      timeline.call(speak("particle-gather"), undefined, 0.2);
      timeline.call(speak("particle-dissolve"), undefined, shatterAt + UNIT_SHATTER * 0.2);
    }, node);

    return () => {
      context.revert();
      node.style.height = "";
      debrisNode.replaceChildren();
    };
  }, [reducedMotion, services.length]);

  return (
    /*
     * A tall track with a sticky viewport inside it, rather than a ScrollTrigger
     * pin.
     *
     * A pin holds the section by moving it every frame to cancel the scroll.
     * Under a scrubbed timeline that correction is always a frame or two behind
     * the scroll itself, and the reader sees the whole section shaking. Native
     * sticky is held by the compositor, so it does not move at all and there is
     * nothing to shake; ScrollTrigger is left doing the one job it is good at,
     * which is reading progress.
     *
     * The track has no height until the effect measures one, so with no
     * JavaScript, or under reduced motion, this is an ordinary section.
     */
    <div ref={root} className="relative w-full">
      <div className="sticky top-0 flex min-h-[100svh] flex-col justify-center overflow-hidden py-12">
        <div ref={header} className="page-shell">
          <p className="eyebrow text-accent">{eyebrow}</p>
          <ParticleText driven as="h2" className="section-title mt-3 max-w-[20ch] text-balance">
            {heading}
          </ParticleText>
        </div>

        <ul
          ref={stage}
          className="mt-10 flex gap-5 overflow-x-auto px-gutter pb-4 md:overflow-visible"
        >
          {services.map((service, index) => (
            <li key={service.id} data-card className="w-[17rem] shrink-0 md:w-[18rem]">
              <Link
                href={`/${locale}/services/${service.slug}`}
                className="pin-lift group flex h-full flex-col overflow-hidden rounded-[var(--radius-pin,8px)] border border-line bg-surface-2"
              >
                <span className="relative block aspect-[4/3] w-full overflow-hidden bg-surface">
                  {service.cover ? (
                    <Image
                      src={service.cover.url}
                      alt={service.cover.alt}
                      fill
                      sizes="(min-width: 768px) 18rem, 17rem"
                      className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-[1.04]"
                    />
                  ) : null}
                  <span
                    aria-hidden
                    className="absolute bottom-0 start-0 bg-surface-2/85 px-3 py-1 text-sm text-muted"
                    style={{ fontFamily: "var(--font-mono), monospace" }}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                </span>
                <span className="flex flex-1 flex-col p-6">
                  <span className="block text-xl font-semibold leading-tight">{service.name}</span>
                  {service.summary ? (
                    <span className="mt-2 block text-sm leading-relaxed text-muted">
                      {service.summary}
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        {/* Debris sits outside the blurred content so the shards stay sharp. */}
        <div ref={debris} aria-hidden className="pointer-events-none absolute inset-0" />
      </div>
    </div>
  );
}

/**
 * How tall the scroll track has to be for the whole scene to play out.
 *
 * One viewport for the sticky panel itself, plus the scroll budget of every
 * unit. Re-applied on every ScrollTrigger refresh, so rotating a phone or
 * resizing a window re-measures rather than keeping a stale pixel count.
 */
function setTrackHeight(track: HTMLElement, units: number) {
  track.style.height = `${window.innerHeight * (1 + SCROLL_PER_UNIT * units)}px`;
}

/* ------------------------------------------------------------------ stage */

/**
 * Take the cards out of flow, stack them on one stage, and work out where each
 * one parks.
 *
 * The stage keeps the height it had as a row, otherwise it collapses the moment
 * its children go absolute and the section loses a screenful of height.
 *
 * The returned offsets are the x of each slot relative to the stage centre, so
 * a full row sits centred whatever the viewport. How many slots there are is
 * whatever fits: one on a phone, three or four on a laptop.
 */
function liftCardsOntoStage(stageNode: HTMLElement, cards: HTMLElement[]): number[] {
  const cardWidth = cards[0].offsetWidth;
  const available = stageNode.clientWidth;

  gsap.set(stageNode, {
    height: stageNode.offsetHeight,
    position: "relative",
    overflow: "hidden",
    display: "block",
  });
  gsap.set(cards, {
    position: "absolute",
    left: "50%",
    top: "50%",
    xPercent: -50,
    yPercent: -50,
    autoAlpha: 0,
    willChange: "transform, opacity",
  });

  const perRow = clamp(
    Math.floor((available + SLOT_GAP) / (cardWidth + SLOT_GAP)),
    1,
    cards.length,
  );
  const direction = isRtl() ? -1 : 1;

  return Array.from(
    { length: perRow },
    (_, slot) => (slot - (perRow - 1) / 2) * (cardWidth + SLOT_GAP) * direction,
  );
}

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  return rows;
}

/** Total scroll units: every card arrives, every row but the last leaves. */
function sceneUnits(rows: HTMLElement[][]): number {
  const arrivals = rows.reduce((total, row) => total + row.length, 0) * UNIT_ARRIVE;
  return arrivals + (rows.length - 1) * UNIT_CLEAR + UNIT_SHATTER;
}

/* ----------------------------------------------------------- choreography */

/**
 * Rows assembling one card at a time.
 *
 * Returns the point on the timeline where the last row stands complete, which
 * is where the break-up starts.
 */
function addAssembly(
  timeline: gsap.core.Timeline,
  rows: HTMLElement[][],
  slots: number[],
): number {
  const offstage = () => window.innerWidth * 0.7 * (isRtl() ? -1 : 1);
  let at = 0;

  rows.forEach((row, rowIndex) => {
    row.forEach((card, slot) => {
      const tilt = 5 + jitter(slot, 1) * 4;

      timeline.fromTo(
        card,
        {
          x: () => offstage(),
          y: -60 - jitter(slot, 2) * 40,
          rotationZ: tilt * (isRtl() ? -1 : 1),
          scale: 0.88,
          autoAlpha: 0,
        },
        {
          x: slots[slot],
          y: 0,
          rotationZ: 0,
          scale: 1,
          autoAlpha: 1,
          duration: UNIT_ARRIVE,
          ease: "power3.out",
        },
        at,
      );
      at += UNIT_ARRIVE;
    });

    // The last row never leaves - it breaks apart where it stands.
    if (rowIndex === rows.length - 1) return;

    const stagger = row.length > 1 ? (UNIT_CLEAR * 0.25) / (row.length - 1) : 0;
    timeline.to(
      row,
      {
        x: () => -offstage(),
        rotationZ: (index: number) => -(4 + jitter(index, 3) * 4) * (isRtl() ? -1 : 1),
        scale: 0.88,
        autoAlpha: 0,
        duration: UNIT_CLEAR * 0.75,
        ease: "power2.in",
        stagger,
      },
      at,
    );
    at += UNIT_CLEAR;
  });

  return at;
}

/**
 * The row breaking apart.
 *
 * The cards dissolve where they stand while a cloud of debris rises out of the
 * space each one occupied, so the particles read as the cards coming apart
 * rather than an effect laid over them. Blur is animated on the two wrappers
 * only - per card it would re-raster every layer on every frame.
 */
function addShatter(
  timeline: gsap.core.Timeline,
  content: HTMLElement[],
  lastRow: HTMLElement[],
  particles: Particle[],
  at: number,
) {
  timeline.to(
    lastRow,
    {
      scale: 0.92,
      autoAlpha: 0,
      duration: UNIT_SHATTER * 0.45,
      ease: "power2.in",
      stagger: { amount: UNIT_SHATTER * 0.1, from: "center" },
    },
    at,
  );

  timeline.to(
    content,
    {
      autoAlpha: 0,
      filter: "blur(14px)",
      duration: UNIT_SHATTER * 0.5,
      ease: "power2.in",
    },
    at + UNIT_SHATTER * 0.35,
  );

  if (particles.length === 0) return;

  const nodes = particles.map((particle) => particle.node);

  timeline
    .fromTo(
      nodes,
      { autoAlpha: 0, scale: 0.4, x: 0, y: 0 },
      {
        // Each shard keeps the weight it was born with; the field is graded by
        // opacity and size alone, never by colour.
        autoAlpha: (index: number) => particles[index].alpha,
        scale: 1,
        duration: UNIT_SHATTER * 0.15,
        ease: "power1.out",
      },
      at + UNIT_SHATTER * 0.1,
    )
    .to(
      nodes,
      {
        x: (index: number) => particles[index].dx,
        y: (index: number) => particles[index].dy,
        rotationZ: (index: number) => particles[index].spin,
        scale: 0.15,
        autoAlpha: 0,
        duration: UNIT_SHATTER * 0.6,
        ease: "power2.out",
        // Flash-in, burst and stagger together stop exactly at the scene end.
        stagger: { amount: UNIT_SHATTER * 0.15, from: "random" },
      },
      at + UNIT_SHATTER * 0.25,
    );
}

/* --------------------------------------------------------------- particles */

/**
 * Where each card of the final row will be standing when it breaks.
 *
 * Measured by parking the card for one frame rather than reconstructing the
 * geometry by hand, so padding, borders and any future layout change are
 * accounted for automatically.
 */
function parkedBoxes(row: HTMLElement[], slots: number[], host: HTMLElement): Box[] {
  const hostBox = host.getBoundingClientRect();

  return row.map((card, slot) => {
    gsap.set(card, { x: slots[slot], y: 0, scale: 1, autoAlpha: 1 });
    const box = card.getBoundingClientRect();
    gsap.set(card, { autoAlpha: 0 });

    return {
      left: box.left - hostBox.left,
      top: box.top - hostBox.top,
      width: box.width,
      height: box.height,
    };
  });
}

/**
 * Build the debris field once, in the DOM rather than in JSX.
 *
 * Rendering it from React would mean either a hydration mismatch or shipping a
 * couple of hundred empty spans in the server HTML for something purely
 * decorative.
 *
 * Particles are monochrome by design: `--ink` is the one token that is white on
 * the dark theme and near-black on the light one, so the debris always reads as
 * the page's own ink rather than as a colour effect. Weight varies by opacity
 * and size, never by hue.
 */
function spawnParticles(host: HTMLElement, boxes: Box[]): Particle[] {
  if (boxes.length === 0) return [];

  const perBox = Math.max(
    8,
    Math.floor(Math.min(PARTICLES_PER_CARD, PARTICLES_MAX / boxes.length)),
  );
  const fragment = document.createDocumentFragment();
  const particles: Particle[] = [];

  boxes.forEach((box, boxIndex) => {
    for (let n = 0; n < perBox; n += 1) {
      const seed = boxIndex * perBox + n;
      const offsetX = jitter(seed, 1);
      const offsetY = jitter(seed, 2);
      const size = 2 + jitter(seed, 3) * 5;
      const alpha = 0.3 + jitter(seed, 5) * 0.6;
      const node = document.createElement("span");

      node.style.cssText = [
        "position:absolute",
        `left:${box.left + offsetX * box.width}px`,
        `top:${box.top + offsetY * box.height}px`,
        `width:${size}px`,
        `height:${size}px`,
        `border-radius:${jitter(seed, 4) > 0.6 ? "50%" : "1px"}`,
        "background:var(--ink)",
        "opacity:0",
        "will-change:transform,opacity",
      ].join(";");
      fragment.append(node);

      // Outward from the card centre, so each card bursts as its own cloud,
      // with a little downward bias so the debris falls rather than floats.
      const reach = 90 + jitter(seed, 6) * 220;
      particles.push({
        node,
        dx: (offsetX - 0.5) * 2 * reach,
        dy: (offsetY - 0.5) * 2 * reach + 60,
        spin: (jitter(seed, 7) - 0.5) * 300,
        alpha,
      });
    }
  });

  host.replaceChildren(fragment);
  return particles;
}
