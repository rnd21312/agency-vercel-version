"use client";

import { useEffect, useRef } from "react";

/**
 * Where the viewer is looking, as two numbers in -1..1.
 *
 * On a desktop that is the pointer: the cursor's position in the window, which
 * is as much of a head as a mouse can be. On a phone it is the device itself -
 * the gyroscope, read relative to however the reader happened to be holding it
 * when they arrived, so "centre" is wherever they started rather than face-down
 * on a table.
 *
 * The two never run together. A phone has no cursor to follow, and a laptop with
 * a touchscreen should not have the scene lurch because someone nudged the lid.
 *
 * Returns a ref, not state: the scene reads it every frame inside `useFrame`,
 * and routing sixty updates a second through React would re-render the whole
 * canvas tree for a number the renderer reads directly.
 */
export type LookInput = { x: number; y: number };

/** How far the phone tilts, in degrees, for the full range of the look. */
const TILT_YAW_RANGE = 45;
const TILT_PITCH_RANGE = 32;

export function useLookInput(enabled: boolean) {
  const look = useRef<LookInput>({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled) return;

    const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;

    if (!touch) {
      const onPointer = (event: PointerEvent) => {
        look.current.x = (event.clientX / window.innerWidth) * 2 - 1;
        look.current.y = (event.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener("pointermove", onPointer, { passive: true });
      return () => window.removeEventListener("pointermove", onPointer);
    }

    // Captured on the first reading and kept: the neutral pose is how the
    // reader is already holding the phone.
    let origin: { beta: number; gamma: number } | null = null;

    const onOrient = (event: DeviceOrientationEvent) => {
      const { beta, gamma } = event;
      if (beta === null || gamma === null) return;
      if (!origin) origin = { beta, gamma };

      // Wrapped, so a reading that crosses the 180 degree seam does not throw
      // the scene right round.
      const wrap = (value: number) => ((value + 540) % 360) - 180;
      look.current.x = clamp(wrap(gamma - origin.gamma) / TILT_YAW_RANGE);
      look.current.y = clamp(wrap(beta - origin.beta) / TILT_PITCH_RANGE);
    };

    window.addEventListener("deviceorientation", onOrient);

    /**
     * iOS hands out motion data only after an explicit grant, and only from a
     * user gesture. One tap anywhere is the gesture; if it is refused, the hero
     * simply holds its composed framing, which is a complete picture on its own.
     */
    const gate = (
      window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<PermissionState>;
      }
    )?.requestPermission;

    const ask = () => {
      gate?.().catch(() => {});
      window.removeEventListener("touchend", ask);
    };
    if (typeof gate === "function") window.addEventListener("touchend", ask, { passive: true });

    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      window.removeEventListener("touchend", ask);
    };
  }, [enabled]);

  return look;
}

function clamp(value: number) {
  return Math.max(-1, Math.min(1, value));
}
