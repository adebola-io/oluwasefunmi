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

export interface BusayomiGlyphInfo {
  name: string;
  adv: number;
  d: string;
  strokes: number;
}

export interface BusayomiData {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  xHeight: number;
  capHeight: number;
  names: string[];
  cmap: Record<string, string>;
  glyph(name: string): BusayomiGlyphInfo | null;
}

export interface BusayomiWriterApi {
  write(
    target: string | Element,
    text: string | string[],
    options?: BusayomiWriterOptions
  ): BusayomiPen;
  shape(
    text: string,
    options?: { ligatures?: boolean; variations?: boolean }
  ): (string | null)[];
  data: BusayomiData;
  version: string;
}

declare global {
  var BusayomiWriter: BusayomiWriterApi | undefined;
}

/** Set when a bundler loads the script as CommonJS (production builds). */
declare const BusayomiWriterModule: BusayomiWriterApi | undefined;
export default BusayomiWriterModule;
