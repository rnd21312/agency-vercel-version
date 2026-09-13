"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

import { MOUNTAIN_POS, MOUNTAIN_QUAT, PHASE, easeInOut, span } from "./hero-phases";
import { uploadToGpu } from "./upload-to-gpu";

/**
 * The range.
 *
 * `public/models/mountain/scene.gltf` at its own units, placed at the transform
 * the shot was blocked out at - see the blocking block in `hero-phases.ts`. The
 * terrain is one unit across and the reader is standing on it, which is why
 * nothing here fits the model to the frame.
 *
 * In the score the range is the opening frame and the occluder: the headline
 * rises from behind its ridge, the black hole climbs out from behind it, and
 * then - once the reader has had the held beat - the range sinks and dissolves,
 * leaving the disc alone on black. The fade is a real material fade rather than a
 * move off-screen: a range still in the frustum during the fall would be flown
 * through.
 */

/** How far the range drops as it leaves, in world units. */
const EXIT_DROP = 0.35;

export function Mountain({
  progressRef,
  still = false,
  onReady,
}: {
  progressRef: React.RefObject<number>;
  still?: boolean;
  onReady?: () => void;
}) {
  const [scene, setScene] = useState<THREE.Object3D | null>(null);
  const group = useRef<THREE.Group>(null);
  const materials = useRef<THREE.Material[]>([]);
  /** Frames drawn with the range in them; ready is reported after the first. */
  const drawn = useRef(0);
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const root = useThree((state) => state.scene);

  /**
   * Loaded here rather than through `useLoader`, which suspends: the hero would
   * render nothing until ~30MB of geometry and texture had decoded. A failure
   * leaves `scene` null and the hero keeps its starfield rather than taking the
   * page down with it.
   */
  useEffect(() => {
    let cancelled = false;

    new GLTFLoader().load(
      "/models/mountain/scene.gltf",
      (gltf) => {
        if (cancelled) return;

        // Collected once, so the exit fade walks a short array every frame
        // rather than traversing the whole model.
        const collected: THREE.Material[] = [];
        gltf.scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) return;
          (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(
            (material) => {
              material.transparent = true;
              material.needsUpdate = true;
              collected.push(material);
            },
          );
        });
        materials.current = collected;

        // Mounted only once it is on the GPU; ready is reported from the frame
        // loop, once it has actually been drawn - see `upload-to-gpu.ts`.
        uploadToGpu(gltf.scene, gl, camera, root)
          .catch((error) => console.warn("Mountain: GPU upload failed", error))
          .finally(() => {
            if (!cancelled) setScene(gltf.scene);
          });
      },
      undefined,
      (error) => {
        console.warn("Mountain: failed to load /models/mountain/scene.gltf", error);
        // Report ready anyway; a loader that never lifts is worse than a hero
        // missing one layer.
        onReady?.();
      },
    );

    return () => {
      cancelled = true;
    };
  }, [onReady, gl, camera, root]);

  useFrame(() => {
    const node = group.current;
    if (!node) return;

    // This runs before the frame is drawn, so the second call is the first one
    // after the range has actually been on screen.
    drawn.current += 1;
    if (drawn.current === 2) onReady?.();

    const progress = still ? 0 : (progressRef.current ?? 0);
    const exit = easeInOut(span(progress, PHASE.holdEnd, PHASE.mountainOut));

    node.position.set(
      MOUNTAIN_POS[0],
      MOUNTAIN_POS[1] - exit * EXIT_DROP,
      MOUNTAIN_POS[2],
    );

    const opacity = 1 - exit;
    node.visible = opacity > 0.01;
    materials.current.forEach((material) => {
      material.opacity = opacity;
    });
  });

  if (!scene) return null;

  return (
    <group
      ref={group}
      position={[MOUNTAIN_POS[0], MOUNTAIN_POS[1], MOUNTAIN_POS[2]]}
      quaternion={[MOUNTAIN_QUAT[0], MOUNTAIN_QUAT[1], MOUNTAIN_QUAT[2], MOUNTAIN_QUAT[3]]}
    >
      <primitive object={scene} />
    </group>
  );
}
