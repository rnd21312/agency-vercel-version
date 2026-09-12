/**
 * The hero's scroll score, and the blocking it plays on.
 *
 * One number - `progress`, 0..1 across the hero section's scroll length -
 * drives every layer: the WebGL scene, the DOM copy, and the fade to black.
 * The phase boundaries live here rather than in each component so the beats
 * stay in sync when one of them is retimed; a value nudged in the scene alone
 * is how the copy ends up fading over the wrong beat.
 *
 * The score, in order:
 *
 *   0.00 - 0.24  the black hole rises from behind the range; copy fades out
 *   0.24 - 0.46  a held beat - nothing moves but the disc's own rotation
 *   0.46 - 0.68  the range sinks away and the sky drains to pure black
 *   0.68 - 1.00  the camera falls into the core and the frame goes black
 */

/**
 * The blocking, read out of `hero-section.blend` rather than eyeballed.
 *
 * Both models load at their own units and are placed at the transforms the shot
 * was composed at. Nothing here fits a model to the frame - fitting is what made
 * the range and the disc drift apart from the reference every time a constant
 * moved.
 *
 * These are not the object panel's numbers. Blender's glTF importer turns and
 * offsets mesh data, differently per file, so the panel's transform only means
 * anything next to Blender's own copy of the mesh. What is used here came from
 * exporting that scene back out to glTF and fitting each model's own geometry
 * onto the exported result: the range by its bounding box, the disc by the plane,
 * centre and radius of its ring. Fitting rather than copying, because the
 * exporter re-splits vertices and folds the importer's turns into the mesh, so
 * the exported node transforms do not fit the files this site actually loads.
 * The disc's roll about its own axis is left free - it is a disc, and it spins.
 *
 * Quaternions are in three's `[x, y, z, w]` order, not Blender's `[w, x, y, z]`.
 */
export const CAMERA_POS = [-0.452014, -0.005605, 0.128942] as const;
export const CAMERA_QUAT = [0.015277, -0.797717, 0.084051, 0.59695] as const;

export const MOUNTAIN_POS = [-0.062191, 0.029147, -0.016312] as const;
export const MOUNTAIN_QUAT = [0, 0, 0, 1] as const;

export const BLACKHOLE_POS = [0.906042, 0.294056, 0.556937] as const;
export const BLACKHOLE_QUAT = [0.071234, 0.02804, 0.083528, 0.993561] as const;
/**
 * The export arrives ~3300 units across and the scene takes it down to about
 * 1.2. Mirrored in the source file; the mirror is dropped here because a negative
 * scale flips every triangle's winding and the accretion renders inside-out.
 */
export const BLACKHOLE_SCALE = 0.00036282;

/**
 * The ring plane's normal in the export's own space, fitted from its geometry.
 * The disc spins about this, not about a cardinal axis: it is 22 degrees off
 * local Y, and spinning about Y instead tips the disc edge-on within seconds.
 */
export const BLACKHOLE_AXIS = [0.3661, -0.9306, 0.0001] as const;

/** The Sun's direction in the same scene, as a position to place a light at. */
export const SUN_POS = [1.9, 0.63, 0.5] as const;

/**
 * Horizontal field of view, in degrees: the file's 34.8mm lens on a 36mm sensor.
 * Horizontal rather than vertical because that is the axis Blender fits a
 * landscape render to, and because holding it fixed keeps the same amount of the
 * range in frame as the viewport gets taller.
 */
export const CAMERA_HFOV = 54.711;
/** A portrait viewport would otherwise open the vertical view to a fisheye. */
export const CAMERA_MAX_VFOV = 62;

/** Vertical field of view for an aspect ratio, in degrees. */
export function verticalFov(aspect: number) {
  const half = Math.atan(Math.tan((CAMERA_HFOV * Math.PI) / 360) / aspect);
  return Math.min((half * 360) / Math.PI, CAMERA_MAX_VFOV);
}

export const PHASE = {
  /** Black hole climbs from behind the summit into frame. */
  riseStart: 0,
  riseEnd: 0.24,
  /** Copy is gone well before the rise finishes, so it never crosses the disc. */
  copyOut: 0.16,
  /** The held beat ends and the range starts to leave. */
  holdEnd: 0.46,
  /** Range gone, sky black. */
  mountainOut: 0.68,
  /** Camera has reached the core. */
  diveEnd: 1,
} as const;

/** Normalised position inside `[from, to]`, clamped to 0..1. */
export function span(progress: number, from: number, to: number) {
  if (to <= from) return progress >= to ? 1 : 0;
  return Math.min(Math.max((progress - from) / (to - from), 0), 1);
}

/** Smooth in and out, so a phase starts and ends without a visible corner. */
export function easeInOut(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Fast then settling - for anything arriving. */
export function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

/** Slow then accelerating - for the fall into the core. */
export function easeIn(t: number) {
  return t * t * t;
}
