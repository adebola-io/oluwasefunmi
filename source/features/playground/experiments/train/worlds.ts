import type { CabinLight, Colour } from "./cabin";
import type { Picture } from "./quality";

const FOLDER = "/source/features/playground/data/images/train";
const files = import.meta.glob<string>(
  [
    "/source/features/playground/data/images/train/*.{webp,bin}",
    "!/source/features/playground/data/images/train/cabin*",
  ],
  { eager: true, import: "default", query: "?url" }
);

function picture(name: string): Picture {
  return {
    full: files[`${FOLDER}/${name}.webp`],
    small: files[`${FOLDER}/${name}-small.webp`],
  };
}

/** Everything a landscape loads. Some share their fine ground detail. */
function art(id: string, detail = id) {
  return {
    model: files[`${FOLDER}/${id}.bin`],
    ground: picture(`${id}-ground`),
    trees: picture(`${id}-trees`),
    things: picture(`${id}-things`),
    detail: picture(`${detail}-detail`),
    panorama: picture(`${id}-panorama`),
  };
}

/**
 * Towards the light, in every world. The studio's key light and each
 * landscape's sun share it, because the landscapes have it painted in.
 */
export const SUN_DIR: Colour = [-0.461, -0.642, 0.612];

/** The land around the loop. All colours are linear light. */
export interface Landscape {
  /** Ground heights, tree spots and trackside things. */
  model: string;
  ground: Picture;
  trees: Picture;
  /** The painted surface of the hut, rocks, poles and fences. */
  things: Picture;
  /** Fine repeating detail: grass in red, gravel in green. */
  detail: Picture;
  /** Everything far away, all the way round. */
  panorama: Picture;
  /** Brings the ground to the colours of the panorama it meets. */
  tint: Colour;
  /** What far things fade to. */
  haze: Colour;
  /** Light left on the ground in the shadow of the train or the tunnel. */
  shade: Colour;
  /** How brightly the trackside things and the trees are shown. */
  thingGain: Colour;
  treeGain: Colour;
  /** Grass varies in colour from blade to blade; sand and stone do not. */
  isGrassy?: boolean;
  /** Turns each tree a different way. Right for figures, not for sunlit trees. */
  isScattered?: boolean;
}

/** Light on the train, track and tunnel out of doors. 1 is a clear day. */
interface Outdoors {
  sun: Colour;
  air: Colour;
}

export interface World {
  id: string;
  name: string;
  /** Light falling into the cabins. */
  cabin: CabinLight;
  /** Leave out for Home, which keeps its studio lamps. */
  outdoors?: Outdoors;
  /** Leave out for Home, which is the bare board. */
  land?: Landscape;
}

// The train goes from one to the next each time it comes through the tunnel,
// and from the last back to the first.
export const WORLDS: World[] = [
  {
    id: "home",
    name: "Home",
    cabin: {
      sky: [0.2, 0.225, 0.27],
      sun: [1.5, 1.5, 1.55],
      sunDir: SUN_DIR,
      lamp: [0.72, 0.5, 0.29],
    },
  },
  {
    id: "mountains",
    name: "Mountains",
    cabin: {
      sky: [0.5, 0.6, 0.72],
      sun: [4.6, 3.9, 2.9],
      sunDir: SUN_DIR,
      lamp: [0.2, 0.14, 0.08],
    },
    outdoors: { sun: [1, 1, 1], air: [1, 1, 1] },
    land: {
      ...art("mountains"),
      tint: [0.8, 0.66, 0.5],
      haze: [0.56, 0.68, 0.8],
      shade: [0.26, 0.33, 0.45],
      thingGain: [0.6, 0.6, 0.6],
      treeGain: [1.75, 1.6, 1.3],
      isGrassy: true,
    },
  },
  {
    id: "desert",
    name: "Desert",
    cabin: {
      sky: [0.58, 0.58, 0.62],
      sun: [4.9, 3.8, 2.6],
      sunDir: SUN_DIR,
      lamp: [0.2, 0.14, 0.08],
    },
    outdoors: { sun: [1.05, 0.96, 0.84], air: [1.05, 0.94, 0.82] },
    land: {
      ...art("desert"),
      tint: [0.68, 0.37, 0.22],
      haze: [0.6, 0.42, 0.3],
      shade: [0.3, 0.32, 0.4],
      thingGain: [0.72, 0.6, 0.5],
      treeGain: [1.1, 1.0, 0.9],
    },
  },
  {
    id: "city",
    name: "City",
    cabin: {
      sky: [0.54, 0.6, 0.7],
      sun: [4.5, 3.7, 2.8],
      sunDir: SUN_DIR,
      lamp: [0.2, 0.14, 0.08],
    },
    outdoors: { sun: [1, 0.96, 0.9], air: [1, 0.98, 0.95] },
    land: {
      ...art("city", "mountains"),
      tint: [0.62, 0.58, 0.5],
      haze: [0.66, 0.68, 0.7],
      shade: [0.3, 0.35, 0.44],
      thingGain: [1.02, 0.85, 0.68],
      treeGain: [1.2, 1.1, 0.95],
      isGrassy: true,
    },
  },
  {
    id: "autumn",
    name: "Autumn",
    cabin: {
      sky: [0.5, 0.54, 0.6],
      sun: [4.7, 3.6, 2.4],
      sunDir: SUN_DIR,
      lamp: [0.2, 0.14, 0.08],
    },
    outdoors: { sun: [1, 0.92, 0.8], air: [1.05, 0.98, 0.86] },
    land: {
      ...art("autumn", "mountains"),
      tint: [0.84, 0.6, 0.4],
      haze: [0.64, 0.64, 0.64],
      shade: [0.3, 0.33, 0.42],
      thingGain: [0.86, 0.76, 0.66],
      treeGain: [1.45, 1.2, 0.95],
    },
  },
  {
    id: "neon",
    name: "Neon",
    cabin: {
      sky: [0.16, 0.08, 0.24],
      sun: [0.1, 0.05, 0.2],
      sunDir: SUN_DIR,
      lamp: [0.62, 0.42, 0.24],
    },
    outdoors: { sun: [0.1, 0.06, 0.2], air: [0.3, 0.17, 0.46] },
    land: {
      ...art("neon", "desert"),
      tint: [0.78, 0.68, 0.68],
      haze: [0.1, 0.04, 0.17],
      shade: [0.8, 0.8, 0.8],
      thingGain: [0.9, 0.82, 0.92],
      treeGain: [1, 1, 1],
    },
  },
  {
    id: "pyramids",
    name: "Pyramids",
    cabin: {
      sky: [0.66, 0.58, 0.46],
      sun: [4.7, 3.7, 2.3],
      sunDir: SUN_DIR,
      lamp: [0.2, 0.14, 0.08],
    },
    outdoors: { sun: [1, 0.93, 0.78], air: [1.2, 0.98, 0.74] },
    land: {
      ...art("pyramids", "desert"),
      tint: [0.84, 0.52, 0.33],
      haze: [0.82, 0.66, 0.44],
      shade: [0.36, 0.36, 0.4],
      thingGain: [0.82, 0.7, 0.56],
      treeGain: [1.2, 1.1, 0.9],
    },
  },
  {
    id: "winter",
    name: "Winter",
    cabin: {
      sky: [0.62, 0.68, 0.8],
      sun: [3.6, 2.9, 2.2],
      sunDir: SUN_DIR,
      lamp: [0.26, 0.18, 0.1],
    },
    outdoors: { sun: [0.8, 0.72, 0.64], air: [1.5, 1.5, 1.6] },
    land: {
      ...art("winter", "desert"),
      tint: [1.06, 0.94, 0.9],
      haze: [0.72, 0.78, 0.88],
      shade: [0.46, 0.54, 0.66],
      thingGain: [0.78, 0.76, 0.76],
      treeGain: [1.36, 1.12, 0.92],
    },
  },
  {
    id: "moon",
    name: "Moon",
    cabin: {
      sky: [0.1, 0.1, 0.11],
      sun: [5, 4.9, 4.7],
      sunDir: SUN_DIR,
      lamp: [0.5, 0.35, 0.2],
    },
    outdoors: { sun: [1.1, 1.22, 1.5], air: [0.22, 0.2, 0.17] },
    land: {
      ...art("moon", "desert"),
      tint: [0.62, 0.62, 0.61],
      haze: [0.1, 0.1, 0.1],
      shade: [0.06, 0.06, 0.07],
      thingGain: [0.75, 0.75, 0.75],
      treeGain: [1, 1, 1],
    },
  },
  {
    id: "zombies",
    name: "Zombies",
    cabin: {
      sky: [0.09, 0.13, 0.12],
      sun: [0.42, 0.68, 0.76],
      sunDir: SUN_DIR,
      lamp: [0.62, 0.42, 0.24],
    },
    outdoors: { sun: [0.11, 0.18, 0.23], air: [0.2, 0.26, 0.17] },
    land: {
      ...art("zombies", "mountains"),
      tint: [0.46, 0.43, 0.34],
      haze: [0.13, 0.18, 0.15],
      shade: [0.5, 0.5, 0.5],
      thingGain: [0.66, 0.66, 0.62],
      treeGain: [1.1, 1.1, 1.05],
      isGrassy: true,
      isScattered: true,
    },
  },
];

/** Inside the tunnel there is only the cabin's own light. */
export const TUNNEL_CABIN: CabinLight = {
  sky: [0.03, 0.02, 0.012],
  sun: [0, 0, 0],
  sunDir: SUN_DIR,
  lamp: [0.62, 0.42, 0.24],
};

export const STOPS = WORLDS.map((world, index) => ({ ...world, index }));
export type Stop = (typeof STOPS)[number];
