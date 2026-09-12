"use client";

import { DirectionProvider } from "@radix-ui/react-direction";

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
 * There is no theme provider: the site is dark-only by design, so `dark` is a
 * static class on `<html>` rather than a runtime preference.
 */
export function Providers({
  children,
  dir,
}: {
  children: React.ReactNode;
  dir: "ltr" | "rtl";
}) {
  return <DirectionProvider dir={dir}>{children}</DirectionProvider>;
}
