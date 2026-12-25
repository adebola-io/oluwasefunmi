import type { Group, PerspectiveCamera, WebGLRenderer } from "three";
import type { SceneTier } from "../city";

export interface ParisOptions {
  base?: string;
  tier?: "low" | "medium";
  compressed?: boolean;
  /** Keeps `used` up to date, for opening-lists.json. */
  record?: boolean;
  signal?: AbortSignal;
  /** 0 to 1, over the first pack only. */
  onProgress?: (progress: number) => void;
}

export interface ParisScene {
  group: Group;
  tier: SceneTier;
  etc: boolean;
  /** Fetches the rest of the city and sharper surfaces, a piece at a time. */
  refine(quiet: () => Promise<void>): Promise<void>;
  /** Draws less, for a slow machine. False when there is nothing left to give. */
  ease(): boolean;
  prepareNight(): Promise<void>;
  setNight(on: boolean, instant?: boolean): Promise<void>;
  /** Above the ground, and above a roof if there is one. */
  lowest(east: number, north: number): number;
  update(camera: PerspectiveCamera, seconds: number): void;
  dispose(): void;
}

export function detectTier(
  gl: WebGLRenderingContext | WebGL2RenderingContext
): "low" | "medium";

export function createParis(
  renderer: WebGLRenderer,
  options?: ParisOptions
): Promise<ParisScene>;
