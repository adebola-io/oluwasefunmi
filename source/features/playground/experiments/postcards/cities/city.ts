import type { Group, PerspectiveCamera, WebGLRenderer } from "three";
import type { FireworksPlan } from "../fireworks/show";

/** East, north and height above the water, in metres. */
export type Place = [east: number, north: number, up: number];

/**
 * Where the camera stands when the card opens. The drawing on the card is made
 * from this exact spot, as a square; `angle` is how much the square takes in.
 */
export interface Opening {
  eye: Place;
  target: Place;
  angle: number;
}

/** How fine a city is drawn, and on how sharp a screen. */
export interface SceneTier {
  name: string;
  dpr: number;
}

/** What every city's 3D scene has to offer the card that opens into it. */
export interface CityScene {
  group: Group;
  tier: SceneTier;
  update(camera: PerspectiveCamera, seconds: number): void;
  ease(): boolean;
  /**
   * Fetches what the opening view could do without. Waits for `quiet` before
   * anything that costs a frame or changes the picture.
   */
  refine(quiet: () => Promise<void>): Promise<void>;
  /** The files `prepareNight` will ask for, so they can be fetched ahead. */
  nightFiles?: string[];
  /** Fetches what only the night needs. Cheap to call again. */
  prepareNight?(): Promise<void>;
  /** Lets night fall, or day break, over a couple of seconds. */
  setNight?(on: boolean, instant?: boolean): Promise<void>;
  /**
   * The lowest the camera may go at a spot, in metres above the water, for a
   * city that knows its own roofs. Goes before the city's own `lowest`, and
   * gives nothing where it doesn't know.
   */
  lowest?(east: number, north: number): number | undefined;
  dispose(): void;
}

export interface LoadOptions {
  signal: AbortSignal;
  onProgress: (progress: number) => void;
}

/** A city you can walk into from its card. */
export interface City {
  /** Whether the scene can turn to night. */
  hasNight: boolean;
  /** Whose clock says when its new year begins. */
  timeZone: string;
  /** Fetches what its fireworks are like. */
  fireworks(): Promise<FireworksPlan>;
  opening: Opening;
  /** The square drawing at full size, shown while the card fills the screen. */
  drawing: string;
  /** Fetches the city's code. Cheap to call again. */
  code(): Promise<unknown>;
  /** The files every visit starts with, whatever the machine. */
  first: string[];
  /** How close and how far the visitor may go. */
  reach: [nearest: number, farthest: number];
  /** How far the eye reaches, in metres, for a city with a longer view. */
  far?: number;
  /** The lowest the camera may go at a spot, in metres above the water. */
  lowest?(east: number, north: number): number;
  /** Who made the data and models. Their licences ask us to say so. */
  credits: string[];
  load(renderer: WebGLRenderer, options: LoadOptions): Promise<CityScene>;
}
