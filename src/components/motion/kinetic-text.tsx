"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Kinetic heading.
 *
 * Words rise and settle in sequence when the heading first comes into view.
 *
 * Driven by a CSS keyframe rather than GSAP, deliberately. A JS tween that
 * animates *from* a hidden state can leave an inline transform behind when it
 * is interrupted - React's double-invoked effect in development, a reverted
 * context, a stale ScrollTrigger measurement - and the result is a heading with
 * its first words clipped away. That happened here, twice. A CSS animation
 * cannot strand inline styles, and if the class is never added the text simply
 * renders normally. Content failing visible is the only acceptable default.
 *
 * The split is per word, never per character: splitting Arabic into characters
 * breaks the cursive joins and renders the word as disconnected letterforms.
 * Word splitting behaves identically in both scripts.
 *
 * The full string stays in one `sr-only` element, so assistive technology reads
 * a normal heading rather than a stream of separate words.
 */
export function KineticText({
  text,
  className,
  as: Tag = "h2",
  step = 60,
}: {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "h3" | "p";
  /** Milliseconds between each word. */
  step?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [run, setRun] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setRun(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -5% 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const words = text.split(" ");

  return (
    <Tag className={className}>
      <span className="sr-only">{text}</span>
      <span ref={ref} aria-hidden data-kinetic={run ? "run" : undefined} className="block">
        {words.map((word, index) => (
          // The separating space is a text node *between* the clip boxes, not
          // inside one: trailing whitespace within an inline-block is trimmed,
          // which ran every word together.
          <span key={`${word}-${index}`}>
            <span className="inline-block overflow-hidden align-bottom">
              <span
                data-word
                className="inline-block"
                style={{ "--kinetic-delay": `${index * step}ms` } as React.CSSProperties}
              >
                {word}
              </span>
            </span>
            {index < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Tag>
  );
}
