/**
 * Domain types for ShiftTeam instructions, steps, and 3D parts manifest.
 *
 * Asset URLs use relative `/models/...` and `/images/...` paths (or
 * `VITE_API_BASE_URL` when configured).
 */

export interface InstructionSummary {
  id: number;
  title: string;
  carModel: string;
  model3dUrl: string;
}

export interface InstructionStep {
  stepNumber: number;
  title: string;
  description: string;
  image2dUrl: string;
}

export interface Instruction {
  id: number;
  title: string;
  carModel: string;
  model3dUrl: string;
  steps: InstructionStep[];
}

/** A frame range of the single animation clip, tied to one instruction step. */
export interface StepRange {
  stepNumber: number;
  from: number;
  to: number;
  title: string;
}

export type PartKind = 'old' | 'new' | 'wire';

export interface PartEntry {
  mesh: string;
  label: string;
  pn: string;
  group: 'spark-plug' | 'high-tension-wire';
  stepIndex: number;
  kind: PartKind;
  pickable: boolean;
}

export interface PartsManifest {
  model: string;
  clip: string;
  fps: number;
  frameStart: number;
  frameEnd: number;
  steps: StepRange[];
  parts: PartEntry[];
}

/** 2D scheme file names, matched to the backend seed by step number. */
export const STEP_IMAGE_FILES: Record<number, string> = {
  1: 'step1.jpg',
  2: 'step2.jpg',
  3: 'step3.jpg',
  4: 'step4.jpg',
  5: 'step5_install.jpg',
  6: 'step6_finish.jpg',
};

export const MODEL_FILE = 'engine_vaz2107.glb';
export const PARTS_MANIFEST_FILE = 'parts.json';

export function stepImageUrl(stepNumber: number): string {
  const file = STEP_IMAGE_FILES[stepNumber];
  return file ? `/images/${file}` : '';
}

export function modelUrl(): string {
  return `/models/${MODEL_FILE}`;
}

/** Extract cylinder suffix (`_01`, `_02`, ...) from a mesh/track node name. */
export function extractCylinderSuffix(name: string): string | null {
  const match = name.match(/(_\d+)$/);
  return match ? match[1] : null;
}
