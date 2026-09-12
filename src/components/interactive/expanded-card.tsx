"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Cards that open where they are.
 *
 * One card is open at a time. Opening it gives it the width the others give up,
 * and the body inside fades in behind that - so the row never reflows the page
 * around it, it only redistributes itself.
 *
 * Ported from the Framer module's behaviour, including its spring: damping 30,
 * stiffness 160, mass 1. CSS cannot run a spring, so the equivalent cubic easing
 * is used, which at this distance is indistinguishable and costs no JavaScript.
 *
 * Hover opens a card on a desktop; a tap or the keyboard opens it anywhere.
 * Every card's text is in the DOM whether it is open or not.
 */
export type ExpandedCardItem = {
  id: string;
  title: string;
  body: string;
  image?: { url: string; alt: string } | null;
};

export function ExpandedCards({
  items,
  className,
}: {
  items: ExpandedCardItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(0);

  return (
    <ul
      // Height is capped, not content-driven: this lives inside a panel exactly
      // one viewport tall, and a row that grows with its open card pushes the
      // scene's own words off the screen.
      className={cn("flex flex-col gap-2 sm:gap-3 md:h-[min(28rem,56svh)] md:flex-row", className)}
      // Leaving the row closes nothing: the last card you looked at stays open,
      // so the row is never in a state with no content showing.
    >
      {items.map((item, index) => {
        const active = index === open;
        return (
          <li
            key={item.id}
            className={cn(
              "group relative overflow-hidden rounded-[var(--radius-pin-lg,32px)] border border-line bg-surface-2",
              "transition-[flex-grow,height] duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
              active ? "md:grow-[3]" : "md:grow",
              // Basis 0 only in the row. In the phone's column the basis is the
              // height, and a zero basis collapsed every card to its border.
              "shrink-0 md:shrink md:basis-0",
              active ? "h-[13rem] sm:h-[16rem] md:h-auto" : "h-[3.75rem] md:h-auto",
            )}
          >
            {item.image ? (
              <Image
                src={item.image.url}
                alt=""
                fill
                sizes="(min-width: 768px) 40vw, 92vw"
                className={cn(
                  "object-cover transition-opacity duration-[520ms]",
                  active ? "opacity-45" : "opacity-20",
                )}
              />
            ) : null}

            <div className="pointer-events-none relative flex h-full flex-col justify-end gap-2 p-4 sm:gap-3 sm:p-6">
              <h3
                className={cn(
                  "text-lg leading-tight font-semibold text-balance transition-transform duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:text-xl",
                  active ? "translate-y-0" : "md:translate-y-2",
                )}
              >
                {item.title}
              </h3>
              {/* Present either way - `max-height` and opacity, not a mount, so
                  the words are searchable and readable by a screen reader while
                  the card is closed. */}
              <p
                className={cn(
                  "prose-body max-w-[42ch] overflow-hidden text-sm text-muted transition-all duration-[520ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
                  active ? "max-h-36 opacity-100" : "max-h-0 opacity-0",
                )}
              >
                {item.body}
              </p>
            </div>

            <button
              type="button"
              // Last in the card and above everything: the media fills the
              // card absolutely, and an earlier button would sit under it.
              className="absolute inset-0 z-10 h-full w-full cursor-pointer text-start"
              aria-expanded={active}
              onFocus={() => setOpen(index)}
              onPointerEnter={() => setOpen(index)}
              onClick={() => setOpen(index)}
            >
              <span className="sr-only">{item.title}</span>
            </button>

          </li>
        );
      })}
    </ul>
  );
}
