// The doodle vocabulary from the doop "Portfolio" canvas: faint abstract
// scribbles, drawn in ink at --opacity-v3-doodle.
export interface DoodlePath {
  t: string;
  d: string;
  sw?: string;
}

export const SHAPES = {
  star: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  spiral:
    "M3 -4 c 6 -2, 10 4, 6 9 c -6 7, -18 2, -18 -8 c 0 -14, 18 -20, 28 -10 c 12 12, 4 32, -14 34 c -22 2, -36 -16, -30 -34",
  sparkle: "M0 -14 L 2 -2 L 14 0 L 2 2 L 0 14 L -2 2 L -14 0 L -2 -2 Z",
  triangle: "M0 -12 L 12 10 L -12 10 Z",
  cloud:
    "M-18 0 c -6 -14, 10 -24, 22 -16 c 6 -12, 26 -10, 28 4 c 14 2, 14 22, 0 24 c -6 10, -24 10, -30 2 c -14 4, -26 -8, -20 -14 Z",
  oval: "M-30 0 c 0 -22, 58 -24, 60 -2 c 2 22, -56 26, -60 4 c -1 -12, 20 -20, 38 -18",
  circle: "M-9 0 a 9 9 0 1 1 18 0 a 9 9 0 1 1 -18 0",
  zigzag: "M-24 7 l 12 -14 l 12 14 l 12 -14 l 12 14",
  plus: "M0 -9 v 18 M -9 0 h 18",
  dots: "M-16 2 h .1 M 0 0 h .1 M 16 -2 h .1",
  asterisk: "M0 -13 v 26 M -12 -7 l 24 14 M 12 -7 l -24 14",
  wave: "M-36 0 c 6 -8, 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0",
  squiggle: "M-20 0 q 5 -10 10 0 t 10 0 t 10 0 t 10 0",
  loops:
    "M-40 10 c 20 -10, 30 -30, 15 -32 c -15 -2, -10 30, 15 30 c 25 0, 30 -30, 15 -32 c -15 -2, -10 30, 15 30 c 20 0, 30 -12, 40 -20",
};

const SHAPE_LIST = Object.values(SHAPES);

/** A small seeded random source, so the server and browser draw the same tile. */
function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DoodleTile {
  seed: number;
  /** Grid cell size in px; one mark at most per cell. */
  cell: number;
  /** Cells along each side of the square tile. */
  cells: number;
  /** Share of cells left empty. */
  skip: number;
}

/** One square of marks on a jittered grid, each kept inside its own cell. */
export function makeTile(tile: DoodleTile): DoodlePath[] {
  const { seed, cell, cells, skip } = tile;
  const random = mulberry32(seed);
  const paths: DoodlePath[] = [];
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      const skipped = random() < skip;
      const shape = SHAPE_LIST[Math.floor(random() * SHAPE_LIST.length)];
      const jitterX = (random() - 0.5) * cell * 0.4;
      const jitterY = (random() - 0.5) * cell * 0.4;
      const rotation = Math.round((random() - 0.5) * 70);
      const scale = (0.4 + random() * 0.5).toFixed(2);
      if (skipped) continue;
      const x = Math.round(column * cell + cell / 2 + jitterX);
      const y = Math.round(row * cell + cell / 2 + jitterY);
      paths.push({
        t: `translate(${x} ${y}) rotate(${rotation}) scale(${scale})`,
        d: shape,
        sw: shape === SHAPES.dots ? "5" : undefined,
      });
    }
  }
  return paths;
}

export const WIDE_TILE: DoodleTile = {
  seed: 11,
  cell: 140,
  cells: 6,
  skip: 0.2,
};
export const NARROW_TILE: DoodleTile = {
  seed: 5,
  cell: 100,
  cells: 6,
  skip: 0.25,
};
