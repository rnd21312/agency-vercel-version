"use client";

import { useState } from "react";

/**
 * The scene's palette, read from the stylesheet rather than hard-coded.
 *
 * WebGL cannot resolve a CSS custom property on its own, and a hex literal in
 * a component is exactly what `CLAUDE.md` forbids - the lights would keep the
 * old accent the day the token changes. So the tokens are read once from the
 * live `.pin-theme` element and handed to the materials and lights as plain
 * strings, which `THREE.Color` parses directly.
 *
 * Falls back to the public palette's own values if the element is missing
 * (a scene mounted outside `.pin-theme`), because a scene with no lights at
 * all is worse than a scene lit with last-known-good colours.
 */
export type SceneColors = {
  accent: string;
  accentHover: string;
  canvas: string;
  ink: string;
};

const FALLBACK: SceneColors = {
  accent: "#5c5cff",
  accentHover: "#7a7aff",
  canvas: "#000000",
  ink: "#ffffff",
};

export function readSceneColors(): SceneColors {
  if (typeof document === "undefined") return FALLBACK;
  const host = document.querySelector(".pin-theme") ?? document.documentElement;
  const styles = getComputedStyle(host);
  const read = (name: string, fallback: string) =>
    styles.getPropertyValue(name).trim() || fallback;

  return {
    accent: read("--accent", FALLBACK.accent),
    accentHover: read("--accent-hover", FALLBACK.accentHover),
    canvas: read("--canvas", FALLBACK.canvas),
    ink: read("--ink", FALLBACK.ink),
  };
}

/**
 * Read once, on the first render.
 *
 * Safe as a lazy initialiser rather than an effect because every consumer is
 * inside the scene chunk, which is imported with `ssr: false` - there is no
 * server render to mismatch against, and the tokens cannot change without a
 * stylesheet change, so there is nothing to subscribe to.
 */
export function useSceneColors(): SceneColors {
  const [colors] = useState<SceneColors>(readSceneColors);
  return colors;
}
