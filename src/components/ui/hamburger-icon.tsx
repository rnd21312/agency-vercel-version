"use client";

import { cn } from "@/lib/utils";

/**
 * The menu button's icon.
 *
 * One continuous stroke that draws itself into three bars or unwinds into a
 * cross - the whole transition is a dash array and an offset on a single path,
 * plus a 45 degree turn on the group. Nothing is added or removed, which is why
 * it reads as one object folding rather than two icons swapping.
 *
 * Ported from the marketplace module (Pixelcot's Hamburger Menu): a Framer
 * component imports the `framer` runtime and the CSP does not load third-party
 * script. The path, the dash pairs, the -32.42 offset and the 600ms curve are
 * the original's.
 *
 * No state and no label of its own: the button that owns it knows whether the
 * menu is open, and says so in one place.
 */
const CURVE = "600ms cubic-bezier(0.4, 0, 0.2, 1)";

export function HamburgerIcon({
  open,
  size = 26,
  strokeWidth = 3,
  className,
}: {
  open: boolean;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden
      focusable="false"
      className={cn("shrink-0", className)}
      style={{
        transform: open ? "rotate(-45deg)" : "rotate(0deg)",
        transition: `transform ${CURVE}`,
      }}
    >
      <path
        d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        strokeDasharray={open ? "20 300" : "12 63"}
        strokeDashoffset={open ? -32.42 : 0}
        style={{ transition: `stroke-dasharray ${CURVE}, stroke-dashoffset ${CURVE}` }}
      />
      <path
        d="M7 16 27 16"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={strokeWidth}
        style={{ transition: `stroke-dasharray ${CURVE}, stroke-dashoffset ${CURVE}` }}
      />
    </svg>
  );
}
