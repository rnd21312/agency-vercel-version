"use client";

import { useState } from "react";
import * as THREE from "three";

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
  accentSoft: string;
  canvas: string;
  ink: string;
};

const FALLBACK: SceneColors = {
  accent: "#5c5cff",
  accentHover: "#7a7aff",
  accentSoft: "#14142e",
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
    accentSoft: read("--accent-soft", FALLBACK.accentSoft),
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

/**
 * Regrade a model's own textures into the site palette.
 *
 * Tinting was not enough: multiplying a red or green texel by violet gives mud,
 * not violet. So each texel's brightness is kept and its hue thrown away, and
 * the brightness is looked up on a ramp through the palette - black, the deep
 * accent, the accent, and white at the top. The rock's shading and the disc's
 * banding survive; their colours become the site's. Used on the black hole
 * only - the range keeps the model's own colours and light.
 *
 * Done in the material's own shader, in the two lines where three multiplies
 * the base colour and emissive textures in, so lighting, tone mapping and the
 * exit fade all still run on the graded result.
 */
export function gradeToPalette(material: THREE.Material, stops: [string, string, string, string]) {
  const [shadow, deep, mid, light] = stops.map((stop) => new THREE.Color(stop));

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGradeShadow = { value: shadow };
    shader.uniforms.uGradeDeep = { value: deep };
    shader.uniforms.uGradeMid = { value: mid };
    shader.uniforms.uGradeLight = { value: light };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "void main() {",
        /* glsl */ `uniform vec3 uGradeShadow;
uniform vec3 uGradeDeep;
uniform vec3 uGradeMid;
uniform vec3 uGradeLight;
vec3 paletteGrade( vec3 linear ) {
  // Ramp on perceived brightness, not linear light, or everything but the
  // highlights lands in the bottom stop.
  float l = pow( clamp( dot( linear, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.0, 1.0 ), 1.0 / 2.2 );
  if ( l < 0.35 ) return mix( uGradeShadow, uGradeDeep, l / 0.35 );
  if ( l < 0.7 ) return mix( uGradeDeep, uGradeMid, ( l - 0.35 ) / 0.35 );
  return mix( uGradeMid, uGradeLight, ( l - 0.7 ) / 0.3 );
}
void main() {`,
      )
      .replace(
        "#include <map_fragment>",
        THREE.ShaderChunk.map_fragment.replace(
          "diffuseColor *= sampledDiffuseColor;",
          "diffuseColor *= vec4( paletteGrade( sampledDiffuseColor.rgb ), sampledDiffuseColor.a );",
        ),
      )
      .replace(
        "#include <emissivemap_fragment>",
        THREE.ShaderChunk.emissivemap_fragment.replace(
          "totalEmissiveRadiance *= emissiveColor.rgb;",
          "totalEmissiveRadiance *= paletteGrade( emissiveColor.rgb );",
        ),
      );
  };
  // The graded shader differs from stock, so it must not share a stock program.
  material.customProgramCacheKey = () => `palette-grade:${stops.join()}`;
  material.needsUpdate = true;
}
