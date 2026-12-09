/**
 * Interactive 3D EngineViewer for ShiftTeam.
 *
 * Uses Three.js Y-up coordinates (glTF export from Blender Z-up):
 *   +Y = up (valve cover), -X = spark-plug side, -Z = front (radiator).
 * Supports orbit/zoom/pan, BVH-accelerated part picking, X-ray transparency on
 * non-target meshes, step-range animation playback, and camera focus presets.
 */

import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

import {Canvas, useFrame, useThree} from '@react-three/fiber';
import {Environment, Lightformer, OrbitControls} from '@react-three/drei';
import type {ThreeEvent} from '@react-three/fiber';
import type {OrbitControls as OrbitControlsImpl} from 'three-stdlib';

import * as THREE from 'three';

import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Icon} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Spinner} from '@astryxdesign/core/Spinner';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

import {Eye, Focus, Pause, Play, RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';

import {
  disposeEngine,
  extractCylinderSuffix,
  filterClipByCylinders,
  loadEngine,
  narrowStepTimeRange,
  pickPart,
  stepRange,
} from './engine';
import type {LoadedEngine} from './engine';
import type {DetailLevel} from '../data/preferences';
import type {PartEntry, PartsManifest} from '../data/types';

const HIGHLIGHT_COLOR = new THREE.Color('#9CC3FF');

function cloneMaterialEntry(
  mat: THREE.Material | THREE.Material[],
  transform: (cloned: THREE.MeshStandardMaterial) => void,
): THREE.Material | THREE.Material[] {
  const apply = (src: THREE.Material) => {
    const cloned = (src as THREE.MeshStandardMaterial).clone();
    transform(cloned);
    return cloned;
  };
  return Array.isArray(mat) ? mat.map(apply) : apply(mat);
}

function disposeMaterialEntry(entry: THREE.Material | THREE.Material[]) {
  if (Array.isArray(entry)) {
    for (const m of entry) {
      m.dispose();
    }
  } else {
    entry.dispose();
  }
}

type OrbitControlsRef = React.RefObject<OrbitControlsImpl | null>;

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

interface EngineViewerProps {
  manifest: PartsManifest;
  modelUrl?: string;
  activeStep: number;
  isUnlocked: boolean;
  selectedParts: string[];
  onSelectPart: (meshName: string) => void;
  onClearSelection?: () => void;
  isPlaying: boolean;
  replayToken?: number;
  onTogglePlay: () => void;
  onAnimationComplete?: () => void;
  isXray: boolean;
  onToggleXray: () => void;
  detailLevel?: DetailLevel;
  showHints?: boolean;
  autoFocusCamera?: boolean;
  onError?: (message: string) => void;
}

function CameraRig({controlsRef}: {controlsRef: OrbitControlsRef}) {
  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      minDistance={0.1}
      maxDistance={3.2}
    />
  );
}

function meshBox(mesh: THREE.Mesh, out: THREE.Box3): THREE.Box3 {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const local = geometry.boundingBox;
  if (!local) {
    return out;
  }
  const rotation = new THREE.Matrix4().extractRotation(mesh.matrixWorld);
  const center = local.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld);
  const extent = local.getSize(new THREE.Vector3()).applyMatrix4(rotation);
  out.expandByPoint(center.clone().add(extent.clone().multiplyScalar(0.5)));
  out.expandByPoint(center.clone().sub(extent.clone().multiplyScalar(0.5)));
  return out;
}

/**
 * Frames the loaded glTF model in Three.js Y-up space:
 * positive Y is above the valve cover, negative X faces the spark plugs.
 */
function FrameCamera({
  engine,
  controlsRef,
  homeRef,
  workRef,
}: {
  engine: LoadedEngine;
  controlsRef: OrbitControlsRef;
  homeRef: React.MutableRefObject<CameraPreset | null>;
  workRef: React.MutableRefObject<CameraPreset | null>;
}) {
  const {camera} = useThree();
  const framedRef = useRef(false);

  useEffect(() => {
    if (framedRef.current) {
      return;
    }
    framedRef.current = true;

    const full = new THREE.Box3();
    const working = new THREE.Box3();
    engine.scene.updateWorldMatrix(true, true);
    engine.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      meshBox(mesh, full);
      if (engine.pickables.has(mesh.name)) {
        meshBox(mesh, working);
      }
    });

    if (full.isEmpty()) {
      return;
    }

    const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
    // Y-up: look from -X (plug side), +Y (above), +Z (slight rear 3/4)
    const direction = new THREE.Vector3(-0.82, 0.30, 0.48).normalize();

    const place = (box: THREE.Box3, margin: number): CameraPreset => {
      const target = box.getCenter(new THREE.Vector3());
      const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.05);
      const distance = (radius / Math.sin(fov / 2)) * margin;
      return {target, position: target.clone().add(direction.clone().multiplyScalar(distance))};
    };

    const engineView = place(full, 1.15);
    const workingView = working.isEmpty() ? engineView : place(working, 1.85);

    camera.position.copy(workingView.position);
    camera.lookAt(workingView.target);
    camera.updateProjectionMatrix();

    homeRef.current = engineView;
    workRef.current = workingView;

    const controls = controlsRef.current;
    if (controls) {
      controls.target.copy(workingView.target);
      controls.update();
    }
  }, [camera, controlsRef, engine, homeRef, workRef]);

  return null;
}

function EngineScene({
  engine,
  activeStep,
  isUnlocked,
  selectedParts,
  onSelectPart,
  onClearSelection,
  onHoverPart,
  isPlaying,
  replayToken,
  onAnimationComplete,
  isXray,
  controlsRef,
  homeRef,
  workRef,
}: {
  engine: LoadedEngine;
  activeStep: number;
  isUnlocked: boolean;
  selectedParts: string[];
  onSelectPart: (meshName: string) => void;
  onClearSelection?: () => void;
  onHoverPart: (meshName: string | null) => void;
  isPlaying: boolean;
  replayToken: number;
  onAnimationComplete?: () => void;
  isXray: boolean;
  controlsRef: OrbitControlsRef;
  homeRef: React.MutableRefObject<CameraPreset | null>;
  workRef: React.MutableRefObject<CameraPreset | null>;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const originalMaterials = useRef(new Map<string, THREE.Material | THREE.Material[]>());
  const selectedMaterials = useRef(new Map<string, THREE.Material | THREE.Material[]>());
  const hoveredMaterials = useRef(new Map<string, THREE.Material | THREE.Material[]>());
  const xrayMaterials = useRef(new Map<string, THREE.Material | THREE.Material[]>());
  const restTransformsRef = useRef(
    new Map<
      string,
      {position: THREE.Vector3; quaternion: THREE.Quaternion; scale: THREE.Vector3}
    >(),
  );
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const activeClipRef = useRef<THREE.AnimationClip | null>(null);
  const timeRangeRef = useRef<{from: number; to: number} | null>(null);
  const finishedRef = useRef(false);
  const lastTickMsRef = useRef<number | null>(null);

  const totalCylinders = useMemo(() => {
    const oldPlugs = engine.parts.filter(
      (part) => part.group === 'spark-plug' && part.kind === 'old',
    );
    return oldPlugs.length || 4;
  }, [engine]);

  const selectedSuffixKey = useMemo(() => {
    if (!isUnlocked) {
      return '';
    }
    const suffixes = new Set<string>();
    for (const name of selectedParts) {
      const suffix = extractCylinderSuffix(name);
      if (suffix) {
        suffixes.add(suffix);
      }
    }
    return [...suffixes].sort().join(',');
  }, [isUnlocked, selectedParts]);

  const activeClip = useMemo(() => {
    if (!selectedSuffixKey) {
      return engine.clip;
    }
    const suffixes = new Set(selectedSuffixKey.split(',').filter(Boolean));
    return filterClipByCylinders(engine.clip, suffixes, totalCylinders);
  }, [engine.clip, selectedSuffixKey, totalCylinders]);

  // Capture initial frame-0 rest poses once per engine so filtered clips leave other parts seated
  useEffect(() => {
    const restMap = restTransformsRef.current;
    restMap.clear();
    const initAction = engine.mixer.clipAction(engine.clip);
    initAction.reset();
    initAction.time = 0;
    initAction.play();
    engine.mixer.update(0);

    const trackTargets = new Set<string>();
    for (const track of engine.clip.tracks) {
      trackTargets.add(track.name.split('.')[0]);
    }
    for (const nodeName of trackTargets) {
      const obj = engine.scene.getObjectByName(nodeName);
      if (obj) {
        restMap.set(nodeName, {
          position: obj.position.clone(),
          quaternion: obj.quaternion.clone(),
          scale: obj.scale.clone(),
        });
      }
    }
    initAction.stop();
    engine.mixer.stopAllAction();
    engine.mixer.uncacheClip(engine.clip);

    return () => {
      restMap.clear();
    };
  }, [engine]);

  // Bind filtered clip for selected cylinders, reset unselected parts to rest, and arm one-shot playback
  useEffect(() => {
    if (actionRef.current) {
      actionRef.current.stop();
    }
    engine.mixer.stopAllAction();
    if (activeClipRef.current && activeClipRef.current !== engine.clip) {
      engine.mixer.uncacheClip(activeClipRef.current);
    }

    for (const [nodeName, pose] of restTransformsRef.current) {
      const obj = engine.scene.getObjectByName(nodeName);
      if (obj) {
        obj.position.copy(pose.position);
        obj.quaternion.copy(pose.quaternion);
        obj.scale.copy(pose.scale);
      }
    }

    const action = engine.mixer.clipAction(activeClip);
    actionRef.current = action;
    activeClipRef.current = activeClip;

    const effectiveStep = isUnlocked ? activeStep : 1;
    const rawRange = stepRange(engine.steps, effectiveStep, engine.frameStart, engine.frameEnd);
    const rawFrom = Math.max(0, (rawRange.from - engine.frameStart) / engine.fps);
    const rawTo = Math.max(0, (rawRange.to - engine.frameStart) / engine.fps);
    const range =
      isUnlocked && activeClip !== engine.clip
        ? narrowStepTimeRange(activeClip, rawFrom, rawTo, engine.fps)
        : {from: rawFrom, to: rawTo};

    timeRangeRef.current = range;
    finishedRef.current = false;
    action.reset();
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.paused = false;
    action.time = range.from;
    action.play();
    engine.mixer.update(0);

    if (!isPlaying || !isUnlocked) {
      action.paused = true;
      lastTickMsRef.current = null;
    } else {
      lastTickMsRef.current = performance.now();
    }

    return () => {
      action.stop();
      engine.mixer.stopAllAction();
      if (activeClip !== engine.clip) {
        engine.mixer.uncacheClip(activeClip);
      }
    };
  }, [activeClip, activeStep, engine, isUnlocked, replayToken]);

  // Replay from step start when Play is clicked after completion
  useEffect(() => {
    const action = actionRef.current;
    const range = timeRangeRef.current;
    if (!action || !range) {
      return;
    }
    if (isPlaying && isUnlocked && finishedRef.current) {
      finishedRef.current = false;
      action.reset();
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      action.paused = false;
      action.time = range.from;
      action.play();
      engine.mixer.update(0);
      lastTickMsRef.current = performance.now();
    } else {
      action.paused = !isPlaying || !isUnlocked || finishedRef.current;
      lastTickMsRef.current = action.paused ? null : performance.now();
    }
  }, [activeClip, engine, isPlaying, isUnlocked]);

  useEffect(() => {
    const onVisibilityChange = () => {
      lastTickMsRef.current =
        !document.hidden && isPlaying && isUnlocked && !finishedRef.current
          ? performance.now()
          : null;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [isPlaying, isUnlocked]);

  useFrame(() => {
    const action = actionRef.current;
    const range = timeRangeRef.current;
    if (!isPlaying || !isUnlocked || finishedRef.current || document.hidden) {
      lastTickMsRef.current = null;
      return;
    }
    if (!action || !range) {
      return;
    }
    const now = performance.now();
    const prev = lastTickMsRef.current;
    lastTickMsRef.current = now;
    const dt = prev === null ? 0 : Math.max(0, (now - prev) / 1000);

    action.paused = false;
    engine.mixer.update(dt);

    if (range.to <= range.from) {
      finishedRef.current = true;
      action.paused = true;
      lastTickMsRef.current = null;
      onAnimationComplete?.();
      return;
    }
    if (action.time >= range.to) {
      action.time = range.to;
      action.paused = false;
      engine.mixer.update(0);
      action.paused = true;
      finishedRef.current = true;
      lastTickMsRef.current = null;
      onAnimationComplete?.();
    }
  });

  // Cache original and highlight material variants once per engine and dispose clones on cleanup
  useEffect(() => {
    const origMap = originalMaterials.current;
    const selMap = selectedMaterials.current;
    const hovMap = hoveredMaterials.current;
    const xrayMap = xrayMaterials.current;

    engine.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      if (!origMap.has(mesh.uuid)) {
        origMap.set(mesh.uuid, mesh.material);
      }
      const orig = origMap.get(mesh.uuid);
      if (!orig) {
        return;
      }
      if (engine.pickables.has(mesh.name)) {
        if (!selMap.has(mesh.uuid)) {
          selMap.set(
            mesh.uuid,
            cloneMaterialEntry(orig, (m) => {
              m.emissive = HIGHLIGHT_COLOR;
              m.emissiveIntensity = 0.65;
            }),
          );
        }
        if (!hovMap.has(mesh.uuid)) {
          hovMap.set(
            mesh.uuid,
            cloneMaterialEntry(orig, (m) => {
              m.emissive = HIGHLIGHT_COLOR;
              m.emissiveIntensity = 0.45;
            }),
          );
        }
      }
    });

    return () => {
      engine.scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) {
          return;
        }
        const orig = origMap.get(mesh.uuid);
        if (orig) {
          mesh.material = orig;
        }
      });
      for (const mat of selMap.values()) {
        disposeMaterialEntry(mat);
      }
      for (const mat of hovMap.values()) {
        disposeMaterialEntry(mat);
      }
      for (const mat of xrayMap.values()) {
        disposeMaterialEntry(mat);
      }
      origMap.clear();
      selMap.clear();
      hovMap.clear();
      xrayMap.clear();
    };
  }, [engine]);

  // Swap cached material variants without cloning on hover/selection/X-ray toggles
  useEffect(() => {
    const selectedSet = new Set<string>(selectedParts);

    engine.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      const original = originalMaterials.current.get(mesh.uuid);
      if (!original) {
        return;
      }

      if (engine.pickables.has(mesh.name)) {
        if (selectedSet.has(mesh.name)) {
          mesh.material = selectedMaterials.current.get(mesh.uuid) ?? original;
        } else if (hovered === mesh.name) {
          mesh.material = hoveredMaterials.current.get(mesh.uuid) ?? original;
        } else {
          mesh.material = original;
        }
        return;
      }

      if (isXray) {
        let xray = xrayMaterials.current.get(mesh.uuid);
        if (!xray) {
          xray = cloneMaterialEntry(original, (m) => {
            m.transparent = true;
            m.opacity = 0.16;
            m.depthWrite = false;
          });
          xrayMaterials.current.set(mesh.uuid, xray);
        }
        mesh.material = xray;
      } else {
        mesh.material = original;
      }
    });
  }, [engine, hovered, isXray, selectedParts]);

  const handleMove = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      const hit = pickPart(engine.pickables, event.ray);
      setHovered(hit);
      onHoverPart(hit);
    },
    [engine, onHoverPart],
  );

  const handleOut = useCallback(() => {
    setHovered(null);
    onHoverPart(null);
  }, [onHoverPart]);

  const pressOrigin = useRef<{x: number; y: number} | null>(null);

  const handleDown = useCallback((event: ThreeEvent<PointerEvent>) => {
    pressOrigin.current = {x: event.clientX, y: event.clientY};
  }, []);

  const handleUp = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      const origin = pressOrigin.current;
      pressOrigin.current = null;
      if (!origin) {
        return;
      }
      const travel = Math.hypot(event.clientX - origin.x, event.clientY - origin.y);
      if (travel > 5) {
        return;
      }
      const name = pickPart(engine.pickables, event.ray);
      if (name) {
        onSelectPart(name);
      } else if (selectedParts.length > 0) {
        onClearSelection?.();
      }
    },
    [engine, onClearSelection, onSelectPart, selectedParts.length],
  );

  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.viewer-canvas canvas');
    if (canvas) {
      canvas.style.cursor = hovered ? 'pointer' : 'grab';
    }
  }, [hovered]);

  return (
    <>
      <primitive
        object={engine.scene}
        onPointerMove={handleMove}
        onPointerOut={handleOut}
        onPointerDown={handleDown}
        onPointerUp={handleUp}
      />
      <CameraRig controlsRef={controlsRef} />
      <FrameCamera engine={engine} controlsRef={controlsRef} homeRef={homeRef} workRef={workRef} />
    </>
  );
}

export function EngineViewer({
  manifest,
  modelUrl,
  activeStep,
  isUnlocked,
  selectedParts,
  onSelectPart,
  onClearSelection,
  isPlaying,
  replayToken = 0,
  onTogglePlay,
  onAnimationComplete,
  isXray,
  onToggleXray,
  detailLevel = 'medium',
  showHints = true,
  autoFocusCamera = true,
  onError,
}: EngineViewerProps) {
  const [engine, setEngine] = useState<LoadedEngine | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoveredName, setHoveredName] = useState<string | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const homeRef = useRef<CameraPreset | null>(null);
  const workRef = useRef<CameraPreset | null>(null);
  const canvasDownRef = useRef<{x: number; y: number} | null>(null);

  useEffect(() => {
    let cancelled = false;
    let activeLoaded: LoadedEngine | null = null;
    setProgress(0);
    setError(null);

    loadEngine(
      modelUrl ?? `/models/${manifest.model}`,
      manifest,
      (event) => {
        if (!cancelled) {
          setProgress(event.total > 0 ? Math.round((event.loaded / event.total) * 100) : null);
        }
      },
    )
      .then((loaded) => {
        if (cancelled) {
          disposeEngine(loaded);
          return;
        }
        activeLoaded = loaded;
        setEngine(loaded);
        setProgress(null);
      })
      .catch((reason: unknown) => {
        if (cancelled) {
          return;
        }
        const message =
          reason instanceof Error ? reason.message : 'Не удалось загрузить 3D-модель двигателя';
        setError(message);
        onError?.(message);
      });

    return () => {
      cancelled = true;
      if (activeLoaded) {
        disposeEngine(activeLoaded);
        activeLoaded = null;
      }
      setEngine(null);
    };
  }, [manifest, modelUrl, onError]);

  const partsByMesh = useMemo(() => {
    const map = new Map<string, PartEntry>();
    manifest.parts.forEach((p) => map.set(p.mesh, p));
    return map;
  }, [manifest]);

  const handleReset = useCallback(() => {
    const home = homeRef.current;
    const controls = controlsRef.current;
    if (!home || !controls) {
      controlsRef.current?.reset();
      return;
    }
    controls.object.position.copy(home.position);
    controls.target.copy(home.target);
    controls.update();
  }, []);

  const handleZoom = useCallback((factor: number) => {
    const controls = controlsRef.current;
    if (!controls) {
      return;
    }
    const target = controls.target;
    const offset = controls.object.position.clone().sub(target);
    const next = THREE.MathUtils.clamp(
      offset.length() * factor,
      controls.minDistance,
      controls.maxDistance,
    );
    offset.setLength(next);
    controls.object.position.copy(target.clone().add(offset));
    controls.update();
  }, []);

  const handleFocusPlugs = useCallback(() => {
    const controls = controlsRef.current;
    const mesh = selectedParts.length > 0 ? engine?.pickables.get(selectedParts[0]) : undefined;
    if (!controls || !engine) {
      return;
    }
    if (!mesh) {
      const work = workRef.current;
      if (work) {
        controls.object.position.copy(work.position);
        controls.target.copy(work.target);
        controls.update();
      }
      return;
    }
    engine.scene.updateWorldMatrix(true, true);
    const box = meshBox(mesh, new THREE.Box3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.025);
    const camera = controls.object as THREE.PerspectiveCamera;
    const fov = (camera.fov * Math.PI) / 180;
    const distance = (radius / Math.sin(fov / 2)) * 3.4;
    const direction = new THREE.Vector3(-0.82, 0.30, 0.48).normalize();
    controls.target.copy(center);
    controls.object.position.copy(center.clone().add(direction.multiplyScalar(distance)));
    controls.update();
  }, [engine, selectedParts]);

  // Auto-focus spark plugs when unlocked if preference enabled
  const prevUnlocked = useRef(isUnlocked);
  useEffect(() => {
    if (autoFocusCamera && isUnlocked && !prevUnlocked.current) {
      handleFocusPlugs();
    }
    prevUnlocked.current = isUnlocked;
  }, [autoFocusCamera, handleFocusPlugs, isUnlocked]);

  const dpr: [number, number] =
    detailLevel === 'low' ? [1, 1] : detailLevel === 'high' ? [1, 2] : [1, 1.5];

  const hoveredInfo = hoveredName ? partsByMesh.get(hoveredName) ?? null : null;

  if (error) {
    return (
      <VStack hAlign="center" vAlign="center" gap={2} height="100%" padding={4}>
        <Text weight="semibold">3D-модель не загрузилась</Text>
        <Text type="supporting" color="secondary">
          {error}
        </Text>
      </VStack>
    );
  }

  if (!engine) {
    return (
      <VStack hAlign="center" vAlign="center" gap={3} height="100%" padding={4} className="blueprint-grid">
        <Spinner label="Загрузка модели двигателя" />
        {progress !== null ? (
          <div style={{width: '16rem'}}>
            <ProgressBar label="Загрузка модели ВАЗ-2107" value={progress} hasValueLabel />
          </div>
        ) : null}
      </VStack>
    );
  }

  return (
    <div
      className="blueprint-grid"
      style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}
    >
      {/* Top-right viewer toolbar */}
      <VStack
        gap={1}
        hAlign="end"
        style={{position: 'absolute', top: '0.75rem', right: '0.75rem', zIndex: 6}}
      >
        <IconButton
          label="Приблизить"
          icon={<Icon icon={ZoomIn} size="sm" />}
          size="sm"
          variant="secondary"
          onClick={() => handleZoom(0.8)}
        />
        <IconButton
          label="Отдалить"
          icon={<Icon icon={ZoomOut} size="sm" />}
          size="sm"
          variant="secondary"
          onClick={() => handleZoom(1.25)}
        />
        <IconButton
          label="Показать весь двигатель"
          icon={<Icon icon={RotateCcw} size="sm" />}
          size="sm"
          variant="secondary"
          onClick={handleReset}
        />
        <IconButton
          label="Фокус на свечах"
          icon={<Icon icon={Focus} size="sm" />}
          size="sm"
          variant="secondary"
          onClick={handleFocusPlugs}
        />
        <Button
          label="X-ray"
          size="sm"
          variant={isXray ? 'primary' : 'secondary'}
          icon={<Icon icon={Eye} size="sm" />}
          onClick={onToggleXray}
        />
        {isUnlocked ? (
          <IconButton
            label={isPlaying ? 'Пауза анимации' : 'Повторить анимацию шага'}
            icon={<Icon icon={isPlaying ? Pause : Play} size="sm" />}
            size="sm"
            variant={isPlaying ? 'primary' : 'secondary'}
            onClick={onTogglePlay}
          />
        ) : null}
      </VStack>

      {/* Hover hint chip or subtle camera control hint */}
      {showHints && hoveredInfo ? (
        <div
          style={{
            position: 'absolute',
            left: '0.75rem',
            bottom: '5.5rem',
            zIndex: 6,
            pointerEvents: 'none',
          }}
        >
          <Card padding={2}>
            <VStack gap={0.5}>
              <Text type="label">{hoveredInfo.label}</Text>
              <Text type="supporting" color="secondary">
                Кат. № {hoveredInfo.pn} · нажмите для выбора
              </Text>
            </VStack>
          </Card>
        </div>
      ) : showHints ? (
        <div
          style={{
            position: 'absolute',
            left: '0.75rem',
            bottom: '5.5rem',
            zIndex: 6,
            pointerEvents: 'none',
          }}
        >
          <Card padding={1.5}>
            <Text type="supporting" color="secondary">
              ЛКМ — вращение · Колёсико — зум · ПКМ — сдвиг
            </Text>
          </Card>
        </div>
      ) : null}

      <Canvas
        className="viewer-canvas"
        camera={{position: [-0.8, 0.45, 0.45], fov: 38, near: 0.01, far: 60}}
        dpr={dpr}
        gl={{antialias: true}}
        onPointerDown={(event) => {
          canvasDownRef.current = {x: event.clientX, y: event.clientY};
        }}
        onPointerMissed={(event) => {
          const origin = canvasDownRef.current;
          canvasDownRef.current = null;
          if (!origin || selectedParts.length === 0) {
            return;
          }
          if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) <= 5) {
            onClearSelection?.();
          }
        }}
        onCreated={({gl}) => {
          gl.setClearColor(0x000000, 0);
        }}
      >
        <ambientLight intensity={0.55} />
        <directionalLight position={[-1.4, 2.2, 1.5]} intensity={1.6} />
        <directionalLight position={[-1.5, 1.0, -1.6]} intensity={0.8} color="#cfe3ff" />
        <directionalLight position={[1.6, 1.8, -0.8]} intensity={0.9} color="#ffe9c9" />
        <Environment resolution={128} frames={1}>
          <Lightformer
            intensity={2.2}
            position={[0, 2.5, 1]}
            rotation-x={Math.PI / 2}
            scale={[4, 4, 1]}
          />
          <Lightformer
            intensity={1.3}
            position={[-3, 1.2, 1]}
            rotation-y={Math.PI / 2}
            scale={[3, 3, 1]}
          />
          <Lightformer
            intensity={1.5}
            position={[3, 0.5, -2]}
            rotation-y={-Math.PI / 2}
            scale={[3, 3, 1]}
          />
          <Lightformer
            intensity={0.7}
            position={[0, -2, 0]}
            rotation-x={-Math.PI / 2}
            scale={[4, 4, 1]}
          />
        </Environment>
        <EngineScene
          engine={engine}
          activeStep={activeStep}
          isUnlocked={isUnlocked}
          selectedParts={selectedParts}
          onSelectPart={onSelectPart}
          onClearSelection={onClearSelection}
          onHoverPart={setHoveredName}
          isPlaying={isPlaying}
          replayToken={replayToken}
          onAnimationComplete={onAnimationComplete}
          isXray={isXray}
          controlsRef={controlsRef}
          homeRef={homeRef}
          workRef={workRef}
        />
      </Canvas>
    </div>
  );
}
