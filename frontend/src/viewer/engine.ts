/**
 * 3D engine for the ShiftTeam viewer.
 *
 * Loads the engine GLB once, keeps a single animation mixer for it, and
 * exposes the frame-range mapping between instruction steps and the clip.
 * Picking uses a per-mesh raycast accelerated by three-mesh-bvh, so a tap on
 * a 420-mesh model stays cheap.
 */

import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/examples/jsm/loaders/DRACOLoader.js';
import {MeshBVH, acceleratedRaycast} from 'three-mesh-bvh';

import type {PartEntry, PartsManifest, StepRange} from '../data/types';

THREE.Mesh.prototype.raycast = acceleratedRaycast;

export interface LoadedEngine {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  clip: THREE.AnimationClip;
  clipsByName: Map<string, THREE.AnimationClip>;
  pickables: Map<string, THREE.Mesh>;
  parts: PartEntry[];
  steps: StepRange[];
  fps: number;
  frameStart: number;
  frameEnd: number;
}

export interface EngineLoadProgress {
  loaded: number;
  total: number;
}

const DRACO_DECODER_PATH = '/draco/';

export function loadEngine(
  url: string,
  manifest: PartsManifest,
  onProgress?: (progress: EngineLoadProgress) => void,
): Promise<LoadedEngine> {
  return new Promise((resolve, reject) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_DECODER_PATH);

    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    loader.load(
      url,
      (gltf) => {
        draco.dispose();

        const scene = gltf.scene;
        scene.name = 'engine_root';

        const pickables = new Map<string, THREE.Mesh>();
        const pickableNames = new Set(
          manifest.parts.filter((part) => part.pickable).map((part) => part.mesh),
        );

        scene.traverse((object) => {
          const mesh = object as THREE.Mesh;
          if (!mesh.isMesh) {
            return;
          }
          mesh.castShadow = false;
          mesh.receiveShadow = false;
          mesh.frustumCulled = true;

          if (pickableNames.has(mesh.name)) {
            const geometry = mesh.geometry as THREE.BufferGeometry;
            if (!geometry.boundsTree) {
              geometry.boundsTree = new MeshBVH(geometry);
            }
            pickables.set(mesh.name, mesh);
          }
        });

        const clipsByName = new Map<string, THREE.AnimationClip>();
        for (const clip of gltf.animations) {
          clipsByName.set(clip.name, clip);
        }
        const clip =
          clipsByName.get(manifest.clip) ??
          gltf.animations[0] ??
          new THREE.AnimationClip('idle', 0, []);

        const mixer = new THREE.AnimationMixer(scene);

        resolve({
          scene,
          mixer,
          clip,
          clipsByName,
          pickables,
          parts: manifest.parts,
          steps: manifest.steps,
          fps: manifest.fps,
          frameStart: manifest.frameStart,
          frameEnd: manifest.frameEnd,
        });
      },
      (event) => {
        onProgress?.({
          loaded: event.loaded,
          total: event.total || event.loaded,
        });
      },
      (error) => {
        draco.dispose();
        reject(error instanceof Error ? error : new Error('Не удалось загрузить 3D-модель'));
      },
    );
  });
}

/** Frame range of a step inside the clip, clamped to the clip's own length. */
export function stepRange(
  steps: StepRange[],
  stepNumber: number,
  frameStart: number,
  frameEnd: number,
): {from: number; to: number} {
  const found = steps.find((step) => step.stepNumber === stepNumber);
  if (!found) {
    return {from: frameStart, to: frameEnd};
  }
  return {
    from: Math.max(found.from, frameStart),
    to: Math.min(found.to, frameEnd),
  };
}

/** Extract cylinder suffix (`_01`, `_02`, ...) from a mesh/track node name. */
export function extractCylinderSuffix(name: string): string | null {
  const match = name.match(/(_\d+)$/);
  return match ? match[1] : null;
}

/**
 * Filter an animation clip to tracks belonging to the selected cylinders.
 * When all cylinders (or none) are selected, returns the original clip.
 */
export function filterClipByCylinders(
  clip: THREE.AnimationClip,
  selectedSuffixes: Set<string>,
  totalCylinders: number,
): THREE.AnimationClip {
  if (selectedSuffixes.size === 0 || selectedSuffixes.size >= totalCylinders) {
    return clip;
  }
  const tracks = clip.tracks.filter((track) => {
    const nodeName = track.name.split('.')[0];
    const suffix = extractCylinderSuffix(nodeName);
    return !suffix || selectedSuffixes.has(suffix);
  });
  return new THREE.AnimationClip(`${clip.name}_filtered`, clip.duration, tracks);
}

/**
 * Narrow a step's `[fromSec, toSec]` window down to the sub-interval where the
 * filtered clip actually moves, so selecting cylinder 3 skips waiting on 1 and 2.
 */
export function narrowStepTimeRange(
  clip: THREE.AnimationClip,
  fromSec: number,
  toSec: number,
  fps: number,
): {from: number; to: number} {
  let minMotion = Infinity;
  let maxMotion = -Infinity;
  const pad = fps > 0 ? 1 / fps : 0.04;

  for (const track of clip.tracks) {
    const {times, values} = track;
    const stride = track.getValueSize();
    if (times.length < 2 || stride < 1) {
      continue;
    }
    for (let i = 1; i < times.length; i++) {
      const tPrev = times[i - 1];
      const tCurr = times[i];
      if (tCurr < fromSec - 1e-4 || tPrev > toSec + 1e-4) {
        continue;
      }
      let moved = false;
      const baseA = (i - 1) * stride;
      const baseB = i * stride;
      for (let k = 0; k < stride; k++) {
        if (Math.abs(values[baseB + k] - values[baseA + k]) > 1e-4) {
          moved = true;
          break;
        }
      }
      if (moved) {
        if (tPrev < minMotion) minMotion = tPrev;
        if (tCurr > maxMotion) maxMotion = tCurr;
      }
    }
  }

  if (!Number.isFinite(minMotion) || !Number.isFinite(maxMotion) || maxMotion <= minMotion) {
    return {from: fromSec, to: toSec};
  }
  const narrowedFrom = Math.max(fromSec, minMotion - pad);
  const narrowedTo = Math.min(toSec, maxMotion + pad);
  return narrowedTo > narrowedFrom
    ? {from: narrowedFrom, to: narrowedTo}
    : {from: fromSec, to: toSec};
}

/**
 * Raycast against the pickable meshes and return the name of the part under
 * the pointer. Names come straight from the manifest, so the caller never has
 * to translate a three.js object into a domain part.
 */
export function pickPart(
  pickables: Map<string, THREE.Mesh>,
  ray: THREE.Ray,
): string | null {
  const meshes = [...pickables.values()];
  if (meshes.length === 0) {
    return null;
  }
  const raycaster = new THREE.Raycaster();
  raycaster.set(ray.origin, ray.direction);
  const hits = raycaster.intersectObjects(meshes, false);
  return hits.length > 0 ? hits[0].object.name : null;
}

/** Dispose geometries, materials, textures, and animation caches for a loaded engine. */
export function disposeEngine(loaded: LoadedEngine): void {
  loaded.mixer.stopAllAction();
  loaded.mixer.uncacheRoot(loaded.scene);

  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  loaded.scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of list) {
      if (!mat) {
        continue;
      }
      materials.add(mat);
      for (const value of Object.values(mat as unknown as Record<string, unknown>)) {
        if (value instanceof THREE.Texture) {
          textures.add(value);
        }
      }
    }
  });

  for (const geometry of geometries) {
    const bvhGeometry = geometry as THREE.BufferGeometry & {boundsTree?: {dispose?: () => void}};
    bvhGeometry.boundsTree?.dispose?.();
    bvhGeometry.boundsTree = undefined;
    geometry.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
  }
  for (const material of materials) {
    material.dispose();
  }
}
