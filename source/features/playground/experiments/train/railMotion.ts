import { TRAIN_SCALE } from "./track";

/** How the coach throws you about: board units, and turns in radians. */
export interface Jolt {
  /** Along the coach, across it and up. */
  along: number;
  across: number;
  up: number;
  roll: number;
  nod: number;
}

export const STILL: Jolt = { along: 0, across: 0, up: 0, roll: 0, nod: 0 };

/** Seconds at full speed between one gap in the rails and the next. */
const RAIL = 1.29;
/** The second pair of wheels follows the first over each gap. */
const SECOND_WHEELS = 0.25;

/** A knock that rings and dies away, `since` seconds after it lands. */
function knock(since: number) {
  if (since < 0) return 0;
  return Math.exp(-since * 9.5) * Math.sin(since * 43);
}

/** A different but steady size for each gap in the rails, 0.55 to 1. */
function weight(gap: number) {
  const wave = Math.sin(gap * 12.9898) * 43758.5453;
  return 0.55 + 0.45 * (wave - Math.floor(wave));
}

/**
 * Zero-allocation update of the rail motion jolt written directly into `out`.
 */
export function railMotionInto(
  distance: number,
  speed: number,
  pull: number,
  out: Jolt
): Jolt {
  const gap = Math.floor(distance / RAIL);
  const since = distance - gap * RAIL;
  const before = since + RAIL;
  const hit =
    weight(gap) * (knock(since) + 0.75 * knock(since - SECOND_WHEELS)) +
    weight(gap - 1) * (knock(before) + 0.75 * knock(before - SECOND_WHEELS));
  const side = gap % 2 === 0 ? 1 : -1;
  const t = distance;
  const sway = Math.sin(t * 2.3) * 0.6 + Math.sin(t * 3.71 + 1.3) * 0.4;
  // A quick, constant jiggle: about three uneven little bumps a second.
  const jiggle =
    Math.sin(t * 20.9) * 0.5 +
    Math.sin(t * 13.96 + 0.8) * 0.45 +
    Math.sin(t * 29.3 + 2.1) * 0.2;
  const force = Math.min(1, speed * 1.15);
  // Mostly the coach shifts round you rather than your head turning, so the
  // cabin shakes while the country outside stays steady.
  out.along =
    (-0.05 * pull + (0.005 * hit + 0.0016 * jiggle) * force) * TRAIN_SCALE;
  out.across = 0.016 * sway * force * TRAIN_SCALE;
  out.up = (0.021 * hit + 0.0058 * jiggle) * force * TRAIN_SCALE;
  out.roll = (0.0036 * sway + 0.0034 * hit * side) * force;
  out.nod = 0.0016 * hit * force;
  return out;
}
