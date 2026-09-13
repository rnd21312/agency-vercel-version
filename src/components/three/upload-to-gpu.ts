import * as THREE from "three";

/**
 * Put a loaded model on the GPU before anyone is shown it.
 *
 * `GLTFLoader` resolving means the files are downloaded and decoded, not that
 * the model can draw. Its textures are uploaded, and its shaders compiled, on
 * the first frame it renders - for the range's 8192px texture that is a long,
 * visible stall, and the loader used to lift straight into it. Doing both here,
 * behind the loader, is what makes "loaded" mean "on screen".
 *
 * `targetScene` is the scene the model is about to join, so the shaders compile
 * for its lights; compiled against no lights they would compile again on the
 * first real frame.
 */
export async function uploadToGpu(
  object: THREE.Object3D,
  gl: THREE.WebGLRenderer,
  camera: THREE.Camera,
  targetScene: THREE.Scene,
) {
  object.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      for (const value of Object.values(material)) {
        if ((value as THREE.Texture | null)?.isTexture) gl.initTexture(value as THREE.Texture);
      }
    }
  });
  await gl.compileAsync(object, camera, targetScene);
}
