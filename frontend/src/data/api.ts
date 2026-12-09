/**
 * Backend client.
 *
 * The backend API + static files (`wwwroot/models`, `wwwroot/images`) are the
 * primary source; `public/` acts as an offline fallback when the .NET service
 * is unreachable.
 */

import type {Instruction, InstructionSummary, PartsManifest} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

const LOCAL_CATALOG = '/data/instructions.json';
const LOCAL_MANIFEST = '/models/parts.json';

interface CatalogFile {
  instructions: Instruction[];
}

/** Where an answer came from. `local` means the API did not answer. */
export type DataSource = 'api' | 'local';

/** Resolves a model or 2D scheme path to a relative `/models/...` or `/images/...` path (or `VITE_API_BASE_URL` if configured). */
export function resolveAssetUrl(path: string, source: DataSource): string {
  if (!path) {
    return '';
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (source === 'api' && API_BASE) {
    return `${API_BASE}${normalized}`;
  }
  return normalized;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly isOffline: boolean,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {signal, headers: {Accept: 'application/json'}});
  if (!response.ok) {
    throw new Error(`Запрос ${url} вернул ${response.status}`);
  }
  return (await response.json()) as T;
}

async function fetchLocalCatalog(signal?: AbortSignal): Promise<Instruction[]> {
  const catalog = await fetchJson<CatalogFile>(LOCAL_CATALOG, signal);
  return catalog.instructions ?? [];
}

function toSummary(item: Instruction): InstructionSummary {
  return {
    id: item.id,
    title: item.title,
    carModel: item.carModel,
    model3dUrl: item.model3dUrl,
  };
}

export interface InstructionListResult {
  items: InstructionSummary[];
  source: DataSource;
}

/** Instruction list for the home page and the catalogue. */
export async function loadInstructionList(
  signal?: AbortSignal,
): Promise<InstructionListResult> {
  try {
    const items = await fetchJson<InstructionSummary[]>(`${API_BASE}/api/instructions`, signal);
    return {items, source: 'api'};
  } catch (reason) {
    if (signal?.aborted) {
      throw reason;
    }
    const local = await fetchLocalCatalog(signal);
    return {items: local.map(toSummary), source: 'local'};
  }
}

export interface InstructionResult {
  instruction: Instruction;
  source: DataSource;
}

/** One instruction with its steps. */
export async function loadInstruction(
  id: number,
  signal?: AbortSignal,
): Promise<InstructionResult> {
  try {
    const instruction = await fetchJson<Instruction>(`${API_BASE}/api/instructions/${id}`, signal);
    return {instruction, source: 'api'};
  } catch (reason) {
    if (signal?.aborted) {
      throw reason;
    }
    const local = await fetchLocalCatalog(signal);
    const found = local.find((item) => item.id === id);
    if (!found) {
      throw new ApiError(`Инструкция №${id} не найдена`, true);
    }
    return {instruction: found, source: 'local'};
  }
}

export interface ManifestResult {
  manifest: PartsManifest;
  source: DataSource;
}

/** Parts & animation frame manifest (`/models/parts.json`). */
export async function loadPartsManifest(
  preferredSource: DataSource,
  signal?: AbortSignal,
): Promise<ManifestResult> {
  if (preferredSource === 'api' && API_BASE) {
    try {
      const manifest = await fetchJson<PartsManifest>(
        resolveAssetUrl(LOCAL_MANIFEST, 'api'),
        signal,
      );
      return {manifest, source: 'api'};
    } catch (reason) {
      if (signal?.aborted) {
        throw reason;
      }
    }
  }
  const manifest = await fetchJson<PartsManifest>(LOCAL_MANIFEST, signal);
  return {manifest, source: preferredSource === 'api' && !API_BASE ? 'api' : 'local'};
}
