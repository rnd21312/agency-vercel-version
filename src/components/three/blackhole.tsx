"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import {
  BLACKHOLE_AXIS,
  BLACKHOLE_POS,
  BLACKHOLE_QUAT,
  BLACKHOLE_SCALE,
  PHASE,
  easeOut,
  span,
} from "./hero-phases";
import { gradeToPalette, useSceneColors, type SceneColors } from "./theme-colors";
import { uploadToGpu } from "./upload-to-gpu";

/**
 * The black hole.
 *
 * `public/models/blackhole/scene.gltf` at the export's own colours. The
 * accretion is only made to *emit* its own textures: it sits far behind the
 * range, out of reach of every lamp in the scene, so lit-only it renders as a
 * black ring on a black sky.
 *
 * It climbs from behind the ridge as the reader scrolls, holds, and finally
 * becomes the thing the camera falls into. The camera move itself lives in the
 * scene, not here - this component only ever positions the object.
 */

/**
 * Where it starts, in world units below its resting place. Deep enough that the
 * ridge hides it completely before the reader scrolls.
 */
const RISE_FROM = 0.95;
/** Radians per second of the disc's own turn. The export ships no animation
 *  clips, so the accretion has to be driven here. */
const SPIN = 0.05;

export function Blackhole({
  progressRef,
  still = false,
  onReady,
}: {
  progressRef: React.RefObject<number>;
  still?: boolean;
  onReady?: () => void;
}) {
  const [scene, setScene] = useState<THREE.Object3D | null>(null);
  const spin = useRef(0);
  const group = useRef<THREE.Group>(null);
  const colors = useSceneColors();
  const drawn = useRef(0);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const root = useThree((state) => state.scene);

  /**
   * Loaded imperatively rather than through `useLoader`, which suspends and would
   * hold the rest of the scene hostage to it. A failure still reports ready: a
   * loader that can only be dismissed by success is a permanently blocked page.
   */
  useEffect(() => {
    let cancelled = false;

    new GLTFLoader().load(
      "/models/blackhole/scene.gltf",
      (gltf) => {
        if (cancelled) return;
        // Graded before the upload, so the shaders compiled behind the loader
        // are the graded ones and nothing recompiles on the first frame.
        makeSelfLit(gltf.scene, colors);
        uploadToGpu(gltf.scene, gl, camera, root)
          .catch((error) => console.warn("Blackhole: GPU upload failed", error))
          .finally(() => {
            if (!cancelled) setScene(gltf.scene);
          });
      },
      undefined,
      (error) => {
        console.warn("Blackhole: failed to load /models/blackhole/scene.gltf", error);
        onReady?.();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [onReady, colors, gl, camera, root]);

  /**
   * The blocked-out orientation, and the disc's own axis.
   *
   * The disc turns about its ring plane's own normal (`BLACKHOLE_AXIS`), which
   * is not a cardinal axis in this export. Spinning about local Y instead tips
   * the disc edge-on within seconds - which is exactly what "a bright line
   * instead of the angle it was composed at" looked like.
   */
  const base = useMemo(
    () =>
      new THREE.Quaternion(
        BLACKHOLE_QUAT[0],
        BLACKHOLE_QUAT[1],
        BLACKHOLE_QUAT[2],
        BLACKHOLE_QUAT[3],
      ),
    [],
  );
  const turn = useMemo(() => new THREE.Quaternion(), []);
  const axis = useMemo(
    () => new THREE.Vector3(BLACKHOLE_AXIS[0], BLACKHOLE_AXIS[1], BLACKHOLE_AXIS[2]).normalize(),
    [],
  );

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;

    // Before the frame is drawn: the second call follows the first frame the
    // disc was actually on screen.
    drawn.current += 1;
    if (drawn.current === 2) onReady?.();

    // The disc's own rotation is the one thing that keeps running under reduced
    // motion at zero speed rather than being removed: the accretion turning is
    // the model, not decoration layered on it.
    if (!still) spin.current += delta * SPIN;

    const progress = still ? 0 : (progressRef.current ?? 0);
    const rise = easeOut(span(progress, PHASE.riseStart, PHASE.riseEnd));

    node.position.set(
      BLACKHOLE_POS[0],
      BLACKHOLE_POS[1] - (1 - rise) * RISE_FROM,
      BLACKHOLE_POS[2],
    );
    node.quaternion.copy(base).multiply(turn.setFromAxisAngle(axis, spin.current));
  });

  if (!scene) return null;

  return (
    <group
      ref={group}
      scale={BLACKHOLE_SCALE}
    >
      <primitive object={scene} />
    </group>
  );
}

/**
 * Make the accretion self-lit, in the site's colours.
 *
 * Every surface is regraded through the palette (see `gradeToPalette`), so the
 * export's reds and greens become bands of deep violet, accent and white-hot
 * rather than being tinted into mud. The accretion then emits that graded
 * texture: it sits out of reach of every lamp in the scene. The horizon, the
 * lensing shell and the outer black skin are graded but not lit - lifting them
 * is what turns a black hole into a doughnut.
 */
function makeSelfLit(scene: THREE.Object3D, colors: SceneColors) {
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      const standard = material as THREE.MeshStandardMaterial;
      const name = standard.name ?? "";
      gradeToPalette(standard, [colors.canvas, colors.accentSoft, colors.accent, colors.ink]);
      // The horizon is the one thing in the frame that must stay the page's own
      // black; graded, the lamps turned it into a grey dome.
      if (name.includes("center")) standard.color.set(colors.canvas);
      if (name.includes("center") || name.includes("distortion") || name.includes("blackoutside")) {
        return;
      }

      standard.emissive = new THREE.Color(0xffffff);
      if (!standard.emissiveMap && standard.map) standard.emissiveMap = standard.map;
      standard.emissiveIntensity = name.includes("light") ? 1.6 : 1.15;
      standard.toneMapped = false;
      standard.needsUpdate = true;
    });
  });
}
