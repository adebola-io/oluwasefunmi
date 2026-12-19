/** A picture in two sizes: the full one, and one a phone can hold with ease. */
export interface Picture {
  full: string;
  small: string;
}

export type QualityTier = "low" | "medium" | "high";

export interface TextureCaps {
  ground: readonly [number, number];
  panorama: readonly [number, number];
  things: readonly [number, number];
  trees: readonly [number, number];
  detail: readonly [number, number];
  cabinLight: readonly [number, number];
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

export interface DeviceProfile {
  tier: QualityTier;
  useSmallAssets: boolean;
  dprCap: number;
  shadowSize: number;
  antialias: boolean;
  maxAniso: number;
  groundStep: number;
  serializeTextureUploads: boolean;
  useRgb565: boolean;
  texCaps: TextureCaps;
}

const PROFILES: Record<QualityTier, DeviceProfile> = {
  low: {
    tier: "low",
    useSmallAssets: true,
    dprCap: 1.25,
    shadowSize: 512,
    antialias: false,
    maxAniso: 1,
    groundStep: 2,
    serializeTextureUploads: true,
    useRgb565: true,
    texCaps: {
      ground: [1024, 512],
      panorama: [2048, 256],
      things: [1024, 1024],
      trees: [896, 672],
      detail: [256, 256],
      cabinLight: [512, 512],
    },
  },
  medium: {
    tier: "medium",
    useSmallAssets: true,
    dprCap: 2,
    shadowSize: 768,
    antialias: true,
    maxAniso: 2,
    groundStep: 2,
    serializeTextureUploads: false,
    useRgb565: false,
    texCaps: {
      ground: [2048, 1024],
      panorama: [6144, 448],
      things: [1536, 1536],
      trees: [1280, 960],
      detail: [512, 512],
      cabinLight: [1024, 1024],
    },
  },
  high: {
    tier: "high",
    useSmallAssets: false,
    dprCap: 2,
    shadowSize: 1024,
    antialias: true,
    maxAniso: 8,
    groundStep: 1,
    serializeTextureUploads: false,
    useRgb565: false,
    texCaps: {
      ground: [4096, 2048],
      panorama: [16384, 1024],
      things: [4096, 4096],
      trees: [2560, 1920],
      detail: [1024, 1024],
      cabinLight: [2048, 2048],
    },
  },
};

/** Fetches a model, which is kept zipped. */
export async function fetchModel(url: string) {
  const { body } = await fetch(url);
  if (!body) throw new Error("Empty model");
  const unzipped = body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(unzipped).arrayBuffer();
}

/**
 * Classifies the device so 4GB Android phones stay within a tight RAM and GPU
 * budget while flagship phones and desktops get higher fidelity.
 * In dev, `?light` forces the low-RAM phone tier and `?tier=low|medium|high`
 * selects any tier directly.
 */
export function detectQualityTier(): QualityTier {
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    const forced = params.get("tier");
    if (forced === "low" || forced === "medium" || forced === "high") {
      return forced;
    }
    if (params.has("light")) return "low";
  }

  const nav = navigator as NavigatorWithMemory;
  const memory = nav.deviceMemory;
  const cores = nav.hardwareConcurrency || 4;
  const isCoarse = window.matchMedia("(pointer: coarse)").matches;

  // 4GB (or smaller) phones and low-RAM devices always get the lean profile.
  if (typeof memory === "number" && memory <= 4) {
    return "low";
  }
  if (isCoarse) {
    // Safari and Firefox never say how much memory there is, so an unknown
    // amount must not count as little: that would be every iPhone and iPad.
    // Slow ones are caught by `keepPace`, which draws less sharply.
    return typeof memory === "number" && cores <= 6 ? "low" : "medium";
  }
  if (cores <= 2) return "medium";
  return "high";
}

export function getDeviceProfile(): DeviceProfile {
  return PROFILES[detectQualityTier()];
}

/**
 * Phones and tablets get smaller pictures, plainer distant parts and cheaper
 * shadows. Everything else gets the lot. While developing, adding `?light` to
 * the address shows the phone version on a computer.
 */
export function isHandheld() {
  return detectQualityTier() !== "high";
}
