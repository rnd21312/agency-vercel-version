"use client";

import { useCallback, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { Mountain } from "./mountain";
import { Blackhole } from "./blackhole";
import {
  BLACKHOLE_POS,
  CAMERA_POS,
  CAMERA_QUAT,
  PHASE,
  SUN_POS,
  easeIn,
  easeInOut,
  span,
  verticalFov,
} from "./hero-phases";
import { useSceneColors } from "./theme-colors";
import { useLookInput } from "./use-look-input";

/**
 * Cinematic hero scene.
 *
 * A night sky, the range, and the black hole that rises out from behind it -
 * see `hero-phases.ts` for the score the three of them share. Purely
 * decorative: `aria-hidden` on the wrapper and no interactivity, because the
 * headline and every real link live in the DOM, not in WebGL geometry. That
 * split is what keeps the hero accessible and indexable.
 */

const PARTICLE_COUNT_DESKTOP = 4200;
const PARTICLE_COUNT_MOBILE = 1600;

/** How much of the way to the core the fall covers, and how wide the lens opens
 *  on the way. Stopping just short keeps the last frame inside the accretion
 *  rather than behind it; the fade to black finishes the job. */
const DIVE_REACH = 0.985;
const FOV_DIVE = 78;

/**
 * Deterministic PRNG rather than `Math.random`: the layout only needs to
 * *look* scattered, and a seeded generator keeps `useMemo` pure (stable
 * output for the same inputs) instead of drawing fresh randomness on every
 * evaluation.
 */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The night sky. A shell of points deep enough that the camera falls *through*
 * it during the dive rather than watching it recede, which is what sells the
 * last phase as travel instead of a zoom.
 */
/**
 * A round sprite for the stars.
 *
 * `pointsMaterial` draws squares. That is invisible while every point is far
 * away, and impossible to miss during the dive, when the camera passes close
 * to individual points and each one becomes a grey rectangle sliding across
 * the frame. Generated rather than shipped as a file: it is a radial gradient,
 * and a 64px canvas is smaller than the request for a PNG of one.
 */
function starSprite() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,255,0.65)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(canvas);
}

function Starfield({
  count,
  still,
  colors,
}: {
  count: number;
  still: boolean;
  colors: { ink: string; accentHover: string };
}) {
  const points = useRef<THREE.Points>(null);
  const material = useRef<THREE.PointsMaterial>(null);
  const sprite = useMemo(() => starSprite(), []);
  const life = useRef(0);

  const [positions, tints] = useMemo(() => {
    const random = mulberry32(count);
    const array = new Float32Array(count * 3);
    // White stars with a scattering of accent ones, so the sky is the site's
    // rather than a planetarium's.
    const tint = new Float32Array(count * 3);
    const white = new THREE.Color(colors.ink);
    const violet = new THREE.Color(colors.accentHover);
    for (let i = 0; i < count; i++) {
      (random() < 0.35 ? violet : white).toArray(tint, i * 3);
      // Points inside a sphere shell so the field reads as depth, not a flat wall.
      const radius = 3 + random() * 16;
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(2 * random() - 1);
      array[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      array[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      array[i * 3 + 2] = radius * Math.cos(phi);
    }
    return [array, tint];
  }, [count, colors.ink, colors.accentHover]);

  useFrame((_, delta) => {
    if (!points.current || still) return;
    // Slow drift, and a shallow breath across the whole field. Twinkling star
    // by star needs a shader; at this size nobody can tell the difference.
    points.current.rotation.y += delta * 0.01;
    points.current.rotation.x += delta * 0.0025;
    life.current += delta;
    if (material.current) {
      material.current.opacity = 0.72 + Math.sin(life.current * 0.7) * 0.12;
    }
  });

  return (
    <points ref={points} position={[CAMERA_POS[0], CAMERA_POS[1], CAMERA_POS[2]]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[tints, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={material}
        vertexColors
        size={0.03}
        sizeAttenuation
        map={sprite}
        alphaMap={sprite}
        transparent
        // Additive, so overlapping points brighten instead of stacking grey
        // squares, and `depthWrite: false` keeps them from punching holes in
        // whatever is behind them.
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        opacity={0.75}
      />
    </points>
  );
}

/**
 * The camera move.
 *
 * Held completely still until the range is gone, then pulled into the core on
 * an accelerating curve with the field of view opening at the same time, so
 * the last screen of the hero is a fall rather than a dolly. Kept here rather
 * than in `Blackhole` because it is the *scene's* move: nothing about it
 * belongs to the object being approached.
 */
/**
 * How far the head turns, in radians, at the input's extreme.
 *
 * Deliberately small. A wide swing was tried - a quarter turn each way - and it
 * is the wrong gesture for a hero: the reader loses the composed shot the moment
 * they move the cursor, and the headline swings off the screen with it. This is
 * a glance, not a lookout. Up is given a little more than down because there is
 * nothing below but the slope underfoot.
 */
const LOOK_YAW = 0.085;
const LOOK_UP = 0.06;
const LOOK_DOWN = 0.035;

/**
 * Where the copy hangs in the world.
 *
 * The headline is DOM, not geometry, but it has to behave like everything else
 * in the shot: a thing at a place, that the viewer looks around rather than a
 * label stuck to the lens. So an invisible anchor is projected to the screen
 * every frame and the copy layer is offset by however far it has moved. In
 * front of the camera and a little above its line, which is where the copy
 * already sits.
 */
const COPY_ANCHOR_DISTANCE = 1.1;
const COPY_ANCHOR_LIFT = 0.12;

function CameraRig({
  progressRef,
  still,
  onParallax,
}: {
  progressRef: React.RefObject<number>;
  still: boolean;
  /** Screen offset, in pixels, of the world point the copy hangs at. */
  onParallax?: (x: number, y: number) => void;
}) {
  /**
   * The input turns the *head*, not the scene. Rotating the range instead -
   * which is what this used to do - reads as a model on a turntable; rotating
   * the camera reads as someone standing on the slope looking around. The
   * pointer does it on a desktop and the phone's own gyroscope does it on a
   * phone - see `use-look-input.ts`.
   */
  const pointer = useLookInput(!still);

  const eased = useRef({ x: 0, y: 0 });
  const home = useMemo(() => new THREE.Vector3(...CAMERA_POS), []);
  const core = useMemo(() => new THREE.Vector3(...BLACKHOLE_POS), []);
  const base = useMemo(() => new THREE.Quaternion(...CAMERA_QUAT), []);
  const look = useMemo(() => new THREE.Quaternion(), []);
  const aim = useMemo(() => new THREE.Euler(0, 0, 0, "YXZ"), []);
  const anchor = useMemo(() => {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(
      new THREE.Quaternion(...CAMERA_QUAT),
    );
    return new THREE.Vector3(...CAMERA_POS)
      .add(forward.multiplyScalar(COPY_ANCHOR_DISTANCE))
      .add(new THREE.Vector3(0, COPY_ANCHOR_LIFT, 0));
  }, []);
  const projected = useMemo(() => new THREE.Vector3(), []);

  // The camera is read off the frame state rather than captured from
  // `useThree()`: this component writes to it every frame, and a captured
  // reference mutated after render is exactly what the compiler rules flag.
  useFrame((state, delta) => {
    const perspective = state.camera as THREE.PerspectiveCamera;
    const progress = still ? 0 : (progressRef.current ?? 0);
    const dive = easeIn(span(progress, PHASE.mountainOut, PHASE.diveEnd));

    // Damped, so the head settles instead of tracking the input one to one.
    // The look fades out as the fall starts: you do not glance around while you
    // are going over the edge.
    const damp = 1 - Math.pow(0.0015, delta);
    const hold = 1 - dive;
    // Up and down are not the same distance, so the pitch is scaled by whichever
    // half of the screen the input is in - mapping the whole range in one line
    // would tilt the rest position off the composed shot.
    const aimY = THREE.MathUtils.clamp(pointer.current.y, -1, 1);
    const pitch = aimY < 0 ? -aimY * LOOK_UP : -aimY * LOOK_DOWN;
    eased.current.x = THREE.MathUtils.lerp(eased.current.x, -pointer.current.x * LOOK_YAW, damp);
    eased.current.y = THREE.MathUtils.lerp(eased.current.y, pitch, damp);

    // Applied on top of the blocked-out orientation, not written over it: the
    // shot's framing is the thing being nudged, not replaced.
    aim.set(eased.current.y * hold, eased.current.x * hold, 0);
    perspective.quaternion.copy(base).multiply(look.setFromEuler(aim));

    perspective.position.lerpVectors(home, core, dive * DIVE_REACH);
    perspective.fov = THREE.MathUtils.lerp(
      verticalFov(state.size.width / state.size.height),
      FOV_DIVE,
      easeInOut(dive),
    );
    // The whole scene is about a metre across, so the default 0.1 near plane
    // clips the range the moment the fall starts.
    perspective.near = 0.005;
    perspective.far = 60;
    perspective.updateProjectionMatrix();

    if (!onParallax) return;
    // Projected after the camera is updated, so the copy moves on the same
    // frame as the range rather than one behind it.
    perspective.updateMatrixWorld();
    projected.copy(anchor).project(perspective);
    onParallax((projected.x * state.size.width) / 2, (-projected.y * state.size.height) / 2);
  });

  return null;
}

export function CinematicScene({
  progressRef,
  still = false,
  onReady,
  onParallax,
}: {
  progressRef: React.RefObject<number>;
  /** Reduced motion: everything mounts, nothing animates. */
  still?: boolean;
  /** Fired once the range has resolved (or failed), to lift the loader. */
  onReady?: () => void;
  /** Screen offset of the copy's world anchor, so the DOM copy can follow it. */
  onParallax?: (x: number, y: number) => void;
}) {
  const mobile = typeof window !== "undefined" && window.innerWidth < 768;
  // A phone renders the same scene on a fraction of the GPU. Above ~1.25 the
  // frame budget goes to pixels nobody can resolve, and the scroll stutters.
  const dpr =
    typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio, mobile ? 1.25 : 1.75);
  const colors = useSceneColors();

  /*
   * Only the range lifts the loader.
   *
   * The opening frame is the range and the sky; the black hole is parked below
   * the ridge until the reader scrolls, so nobody can see whether it has loaded.
   * Waiting for both made the hero hostage to ~35MB it does not show - on the
   * deployed site the loader sat on "Entering Orbit" until the safety net fired.
   */
  const reportReady = useCallback(() => onReady?.(), [onReady]);

  return (
    <Canvas
      dpr={dpr}
      camera={{
        position: [CAMERA_POS[0], CAMERA_POS[1], CAMERA_POS[2]],
        near: 0.005,
        far: 60,
      }}
      gl={{ antialias: true, alpha: true }}
    >
      {/* Moonlight carries the snow; the site accent comes in underneath it as
          a ground bounce and a low rim from the direction the disc rises, so the
          rock belongs to this palette without the scene turning violet. These
          light the range at its own colours; the black hole emits and ignores
          them. See `theme-colors.ts` for why these are tokens, not hex literals. */}
      <hemisphereLight args={[colors.ink, colors.accent, 0.55]} />
      {/* Rim from behind the ridge, where the black hole climbs through. */}
      <directionalLight
        position={[BLACKHOLE_POS[0], BLACKHOLE_POS[1], BLACKHOLE_POS[2]]}
        intensity={0.9}
        color={colors.accent}
      />
      {/* The scene's own sun, at the direction it points from in the file. */}
      <directionalLight
        position={[SUN_POS[0], SUN_POS[1], SUN_POS[2]]}
        intensity={1.7}
        color={colors.ink}
      />

      <Starfield
        count={mobile ? PARTICLE_COUNT_MOBILE : PARTICLE_COUNT_DESKTOP}
        still={still}
        colors={colors}
      />
      <Blackhole progressRef={progressRef} still={still} />
      <Mountain progressRef={progressRef} still={still} onReady={reportReady} />
      <CameraRig progressRef={progressRef} still={still} onParallax={onParallax} />
    </Canvas>
  );
}
