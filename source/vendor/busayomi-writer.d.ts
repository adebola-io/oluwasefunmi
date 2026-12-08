// Types for busayomi-writer.js (Busayomi Writer 2.0), kept verbatim next to
// this file. It is a UMD script: imported in the browser, it sets
// globalThis.BusayomiWriter.

export interface BusayomiWriterOptions {
  fontSize?: number;
  color?: string;
  speed?: number;
  strokePause?: number;
  letterPause?: number;
  wordPause?: number;
  linePause?: number;
  lineHeight?: number;
  maxWidth?: number | null;
  align?: "left" | "center" | "right";
  ligatures?: boolean;
  variations?: boolean;
  autoplay?: boolean;
  delay?: number;
  ghost?: string;
  renderer?: "svg" | "canvas";
  pixelRatio?: number;
  respectReducedMotion?: boolean;
}

export interface BusayomiPen {
  play(): BusayomiPen;
  pause(): BusayomiPen;
  restart(): BusayomiPen;
  finish(): BusayomiPen;
  seek(ms: number): BusayomiPen;
  setColor(color: string): BusayomiPen;
  destroy(): void;
  readonly duration: number;
  readonly time: number;
  readonly playing: boolean;
  readonly finished: Promise<void>;
  readonly element: SVGSVGElement | HTMLCanvasElement;
}

export interface BusayomiWriterApi {
  write(
    target: string | Element,
    text: string | string[],
    options?: BusayomiWriterOptions
  ): BusayomiPen;
  version: string;
}

declare global {
  var BusayomiWriter: BusayomiWriterApi | undefined;
}

/** Set when a bundler loads the script as CommonJS (production builds). */
declare const BusayomiWriterModule: BusayomiWriterApi | undefined;
export default BusayomiWriterModule;
