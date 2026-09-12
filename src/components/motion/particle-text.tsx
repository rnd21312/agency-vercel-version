"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/**
 * Type that comes apart.
 *
 * Two behaviours, one sampler:
 *
 * - `ParticleText` settles its letters out of a scattered cloud on the way in
 *   and blows them apart on the way out. Used for headings across the site, so
 *   leaving a section reads as the words dispersing rather than fading.
 * - `ParticleTextFlow` holds its letters still and lets the pointer shove them
 *   out of the way; they spring back. The hero only.
 *
 * **The real text never leaves the DOM.** The canvas is `aria-hidden` and sits
 * on top; the element underneath keeps the words for screen readers, search
 * engines, translation and text selection, and it is what sizes the box. That
 * is the same split the hero's WebGL uses, for the same reason.
 *
 * The physics are ported rather than wrapped: the source components are Framer
 * modules that import the `framer` runtime and pull further modules from
 * framerusercontent.com at import time. Neither can happen here - the runtime
 * does not exist outside Framer, and the site's CSP does not load third-party
 * script. The sampling, the spring constants and the damping below are the
 * originals'.
 */

type Particle = {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
};

/** Alpha a sampled pixel needs before it becomes a particle. */
const ALPHA_CUTOFF = 128;

/** Reused by both components: draw the element's own text, then sample it. */
function sampleText(
  canvas: HTMLCanvasElement,
  source: HTMLElement,
  { gap, dpr }: { gap: number; dpr: number },
): Particle[] {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];

  const box = source.getBoundingClientRect();
  const width = Math.max(1, Math.round(box.width));
  const height = Math.max(1, Math.round(box.height));

  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const computed = window.getComputedStyle(source);
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = computed.color;
  context.font = `${computed.fontStyle} ${computed.fontWeight} ${computed.fontSize}/${computed.lineHeight} ${computed.fontFamily}`;
  // The sampler is drawing the same string the DOM already laid out, so it has
  // to wrap it the same way or the particles spell a different shape.
  context.direction = computed.direction === "rtl" ? "rtl" : "ltr";
  context.textBaseline = "middle";

  const align = computed.textAlign;
  const isCentre = align === "center" || align === "" || align === "start" ? align === "center" : false;
  context.textAlign = isCentre ? "center" : computed.direction === "rtl" ? "right" : "left";

  const fontSize = parseFloat(computed.fontSize) || 16;
  const lineHeight = parseFloat(computed.lineHeight) || fontSize * 1.2;
  const text = (source.textContent ?? "").replace(/\s+/g, " ").trim();

  const words = text.split(" ");
  const lines: string[] = [];
  let current = words[0] ?? "";
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (context.measureText(candidate).width < width) current = candidate;
    else {
      lines.push(current);
      current = words[i];
    }
  }
  if (current) lines.push(current);

  const totalHeight = lines.length * lineHeight;
  const startY = (height - totalHeight) / 2 + lineHeight / 2;
  const x = isCentre ? width / 2 : computed.direction === "rtl" ? width : 0;
  lines.forEach((line, index) => context.fillText(line, x, startY + index * lineHeight));

  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const particles: Particle[] = [];
  const step = Math.max(2, Math.round(gap * dpr));
  for (let y = 0; y < canvas.height; y += step) {
    for (let x2 = 0; x2 < canvas.width; x2 += step) {
      if (pixels[(y * canvas.width + x2) * 4 + 3] <= ALPHA_CUTOFF) continue;
      const px = x2 / dpr;
      const py = y / dpr;
      particles.push({ x: px, y: py, originX: px, originY: py, vx: 0, vy: 0 });
    }
  }

  context.clearRect(0, 0, width, height);
  return particles;
}

/** True only where a real pointer can reach the canvas. */
function usePointerDevice() {
  const [fine, setFine] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setFine(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return fine;
}

function useDevicePixelRatio() {
  // Capped: a 3x phone would sample nine times the pixels for particles a
  // third of a device pixel apart.
  return typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 2);
}

/**
 * Heading type that assembles on the way in and disperses on the way out.
 *
 * The scroll position decides which: a ScrollTrigger on the element's own box
 * reports whether it is on screen, and the particles either home to their pixel
 * or drift off with the velocity they were given.
 */
export function ParticleText({
  children,
  as: Tag = "span",
  className,
  /**
   * Let a scene drive the transitions instead of the element's own position.
   *
   * A heading inside a pinned scene is sticky: it sits still on screen while the
   * page scrolls past its track, so a ScrollTrigger measured from its own box
   * fires at a scroll position that has nothing to do with what the reader can
   * see. Scenes dispatch `particle-gather` and `particle-dissolve` on this
   * element from their own timeline instead - see `deck-scene.tsx`.
   */
  driven = false,
  /** Pixels between sampled points. Lower is denser and costs more. */
  density = 3,
  /** How far the cloud starts from the centre, in pixels. */
  dispersion = 200,
  /** Fraction of the remaining distance closed each frame. */
  speed = 0.14,
  particleSize = 2,
}: {
  children: string;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  className?: string;
  driven?: boolean;
  density?: number;
  dispersion?: number;
  speed?: number;
  particleSize?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const colour = useRef("#ffffff");
  const homing = useRef(true);
  const frame = useRef(0);
  const reducedMotion = usePrefersReducedMotion();
  /**
   * "text" while the words sit still, "particles" while they are arriving or
   * leaving.
   *
   * Only the moving state is drawn as points. Body copy rendered as a dot
   * screen the whole time it is on screen is not a reading experience, and the
   * effect is about the transition anyway - words that gather, hold, and blow
   * away.
   */
  const [phase, setPhase] = useState<"text" | "particles">("text");
  const dpr = useDevicePixelRatio();

  /** Re-sampled on resize and on font swap; the cloud is seeded from it. */
  const build = useCallback(
    (scatter: boolean) => {
      const node = text.current;
      const surface = canvas.current;
      if (!node || !surface) return false;

      colour.current = window.getComputedStyle(node).color;
      const sampled = sampleText(surface, node, { gap: density, dpr });
      if (sampled.length === 0) return false;

      particles.current = scatter
        ? sampled.map((particle) => {
            const angle = Math.random() * Math.PI * 2;
            const radius = Math.random() * dispersion + 50;
            return {
              ...particle,
              x: surface.clientWidth / 2 + Math.cos(angle) * radius,
              y: surface.clientHeight / 2 + Math.sin(angle) * radius,
              vx: 0,
              vy: 0,
            };
          })
        : sampled;
      return true;
    },
    [density, dispersion, dpr],
  );

  /**
   * Enter and exit.
   *
   * The sample is taken at the moment of the transition rather than held from
   * mount, so the particles always match the type as it is actually laid out -
   * after the webfont, at the current width, in the current theme.
   */
  const gather = useCallback(() => {
    homing.current = true;
    if (build(true)) setPhase("particles");
  }, [build]);

  const dissolve = useCallback(() => {
    homing.current = false;
    if (!build(false)) return;
    // Rebuilt rather than mutated in place: this runs during render-adjacent
    // work, where the compiler treats captured values as frozen.
    particles.current = particles.current.map((particle) => ({
      ...particle,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6 - 1.5,
    }));
    setPhase("particles");
  }, [build]);

  /** Driven by a scene: two events, no measuring. */
  useEffect(() => {
    if (reducedMotion || !driven) return;
    const node = wrap.current;
    if (!node) return;

    node.addEventListener("particle-gather", gather);
    node.addEventListener("particle-dissolve", dissolve);
    return () => {
      node.removeEventListener("particle-gather", gather);
      node.removeEventListener("particle-dissolve", dissolve);
    };
  }, [dissolve, driven, gather, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || driven) return;
    const node = wrap.current;
    if (!node) return;

    gsap.registerPlugin(ScrollTrigger);
    const trigger = ScrollTrigger.create({
      trigger: node,
      // The exit has to *play* on screen. Ending at the bottom of the viewport
      // means the words disperse after the reader has already scrolled past
      // them; ending at 45% starts it while the heading is still in the frame.
      start: "top 92%",
      end: "bottom 45%",
      onToggle: (self) => (self.isActive ? gather() : dissolve()),
    });

    return () => trigger.kill();
  }, [dissolve, driven, gather, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || phase !== "particles") return;
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    if (!surface || !context) return;

    const draw = () => {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      context.clearRect(0, 0, width, height);
      context.fillStyle = colour.current;

      let settled = true;
      for (const particle of particles.current) {
        if (homing.current) {
          const dx = particle.originX - particle.x;
          const dy = particle.originY - particle.y;
          if (Math.abs(dx) + Math.abs(dy) > 0.6) {
            particle.x += dx * speed;
            particle.y += dy * speed;
            settled = false;
          } else {
            particle.x = particle.originX;
            particle.y = particle.originY;
          }
        } else {
          particle.x += particle.vx;
          particle.y += particle.vy;
          // A touch of gravity, so the words fall apart rather than drift.
          particle.vy += 0.03;
          if (particle.y < height + 40) settled = false;
        }

        context.beginPath();
        context.arc(particle.x, particle.y, particleSize / 2, 0, Math.PI * 2);
        context.fill();
      }

      // Hand back to the DOM the moment the letters are whole again, so the
      // type on screen is real type: sharp at any zoom, and selectable.
      if (settled) {
        context.clearRect(0, 0, width, height);
        setPhase("text");
        return;
      }

      frame.current = requestAnimationFrame(draw);
    };

    frame.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame.current);
  }, [phase, reducedMotion, speed, particleSize]);

  const dispersing = phase === "particles" && !reducedMotion;

  return (
    <div ref={wrap} data-particle-text className="relative">
      {/* The words themselves, hidden only while the canvas is mid-transition.
          Hidden with opacity, never `color: transparent`: the sampler reads the
          element's own colour, so a transparent fill samples nothing. */}
      <Tag
        ref={text as React.Ref<HTMLHeadingElement>}
        className={className}
        style={dispersing ? { opacity: 0 } : undefined}
      >
        {children}
      </Tag>
      {reducedMotion ? null : (
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}
    </div>
  );
}

/**
 * Type the pointer can push around.
 *
 * Every letter is a cloud of points at rest. Inside `radius` the pointer pushes
 * them away with a force that falls off linearly; a spring pulls each one back
 * to its pixel and 0.95 damping stops it ringing. The hero only - it is a
 * pointer toy, and a page of them would be a page that cannot be read.
 */
export function ParticleTextFlow({
  children,
  as: Tag = "span",
  className,
  density = 3,
  particleSize = 1.6,
  radius = 110,
  returnSpeed = 0.05,
}: {
  children: string;
  as?: "span" | "h1" | "h2" | "h3" | "p";
  className?: string;
  density?: number;
  particleSize?: number;
  radius?: number;
  returnSpeed?: number;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef<Particle[]>([]);
  const pointer = useRef({ x: -1000, y: -1000 });
  const frame = useRef(0);
  const reducedMotion = usePrefersReducedMotion();
  /**
   * Nothing to push with, so nothing to run.
   *
   * On a touch device this loop would redraw a few thousand points every frame
   * for an interaction that cannot happen, on the one device that can least
   * afford it - and it shares the frame with the hero's WebGL. The words stay
   * as DOM text there, which is what they always were underneath.
   */
  const pointerDevice = usePointerDevice();
  const [active, setActive] = useState(false);
  const dpr = useDevicePixelRatio();

  useEffect(() => {
    if (reducedMotion || !pointerDevice) return;
    const node = wrap.current;
    const surface = canvas.current;
    const source = text.current;
    if (!node || !surface || !source) return;

    let cancelled = false;
    const run = () => {
      if (cancelled) return;
      particles.current = sampleText(surface, source, { gap: density, dpr });
      setActive(particles.current.length > 0);
    };

    if (document.fonts?.status === "loaded") run();
    else document.fonts?.ready.then(run).catch(run);

    const observer = new ResizeObserver(run);
    observer.observe(node);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [density, dpr, pointerDevice, reducedMotion, children]);

  /**
   * Listened for on the window, not the canvas.
   *
   * The canvas sits under the hero's WebGL layer and over the copy, and both of
   * those swallow pointer events; a listener on the element itself would never
   * fire. The coordinates are converted into the canvas's own box each move.
   */
  useEffect(() => {
    if (reducedMotion || !active) return;
    const surface = canvas.current;
    if (!surface) return;

    const onMove = (event: PointerEvent) => {
      const box = surface.getBoundingClientRect();
      pointer.current = { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    const onLeave = () => {
      pointer.current = { x: -1000, y: -1000 };
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [active, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || !active) return;
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    if (!surface || !context) return;

    const colour = window.getComputedStyle(text.current ?? surface).color;

    const draw = () => {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      context.clearRect(0, 0, width, height);
      context.fillStyle = colour;

      const { x: mx, y: my } = pointer.current;
      for (const particle of particles.current) {
        const dx = mx - particle.x;
        const dy = my - particle.y;
        const distance = Math.hypot(dx, dy);
        if (distance < radius) {
          const force = (radius - distance) / radius;
          const angle = Math.atan2(dy, dx);
          particle.vx -= Math.cos(angle) * force * 2;
          particle.vy -= Math.sin(angle) * force * 2;
        }

        particle.vx += (particle.originX - particle.x) * returnSpeed;
        particle.vy += (particle.originY - particle.y) * returnSpeed;
        particle.vx *= 0.95;
        particle.vy *= 0.95;
        particle.x += particle.vx;
        particle.y += particle.vy;

        context.beginPath();
        context.arc(particle.x, particle.y, particleSize, 0, Math.PI * 2);
        context.fill();
      }

      frame.current = requestAnimationFrame(draw);
    };

    frame.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame.current);
  }, [active, particleSize, radius, reducedMotion, returnSpeed]);

  return (
    <div ref={wrap} className="relative">
      <Tag
        ref={text as React.Ref<HTMLHeadingElement>}
        className={className}
        // Hidden with opacity, never `color: transparent`: the sampler reads
        // the element's own colour, so a transparent fill samples nothing,
        // which un-hides the text, which samples again. That loop is a flicker.
        style={active && !reducedMotion ? { opacity: 0 } : undefined}
      >
        {children}
      </Tag>
      {reducedMotion ? null : (
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
      )}
    </div>
  );
}
