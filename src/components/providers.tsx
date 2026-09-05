"use client";

import { DirectionProvider } from "@radix-ui/react-direction";
import { ThemeProvider } from "next-themes";

/**
 * App-wide client providers.
 *
 * `DirectionProvider` is not optional for a bilingual site. Radix renders
 * dropdowns, sheets and tooltips through a portal into `<body>`, so they sit
 * outside the subtree that carries `dir`. Without this provider Radix assumes
 * `ltr`, which makes a portalled menu lay out left-to-right and anchor to the
 * wrong edge on Arabic pages - the menu appears on the far left instead of
 * under its trigger.
 *
 * `next-themes` writes the theme class before first paint and persists the
 * choice, so "system" stays a live preference rather than a one-time default.
 */
export function Providers({
  children,
  dir,
}: {
  children: React.ReactNode;
  dir: "ltr" | "rtl";
}) {
  return (
    <DirectionProvider dir={dir}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        {children}
      </ThemeProvider>
    </DirectionProvider>
  );
}
