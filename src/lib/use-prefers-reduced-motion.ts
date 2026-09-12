"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Live media-query state.
 *
 * An external-store subscription rather than effect + setState, so the value is
 * correct on the first client render and a mid-session change (rotating a
 * phone, toggling the OS motion setting) takes effect immediately. Calling
 * setState from an effect to track this instead causes a second render pass on
 * every mount, which React's lint rules flag for good reason.
 *
 * The server snapshot is always `false`. Every consumer either renders behind
 * `dynamic(..., { ssr: false })` or renders identical markup regardless, so
 * that default never reaches real HTML - see `route-transition.tsx` for what
 * happens when it does.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );

  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
