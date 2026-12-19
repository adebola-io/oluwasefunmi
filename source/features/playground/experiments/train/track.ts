// The toy set's measurements, in cqw. The CSS draws with the same numbers
// (see the toy set section of TrainWindow.module.css), so change both together.

export const BOARD = { width: 84, height: 44, radius: 19 };

/** Uniform scale multiplier making the express train, tracks, and tunnel bold & chunky. */
export const TRAIN_SCALE = 1.38;

export const CAR = {
  length: 9 * TRAIN_SCALE,
  /** Side to side, across the track. */
  width: 3.2 * TRAIN_SCALE,
  /** Height of the body, not counting the wheels under it. */
  tall: 2.75 * TRAIN_SCALE,
  /** How rounded the body is, seen from the end. */
  curve: 0.7 * TRAIN_SCALE,
  /** How far the body is raised off the board, on its wheels. */
  lift: 1 * TRAIN_SCALE,
  /** Width of one window. Its shape is 16:9, like the carriage view. */
  paneWidth: 2.133 * TRAIN_SCALE,
  /** Height of the middle of a window above the board. */
  paneHeight: 2.5 * TRAIN_SCALE,
  /** Where the middle of each window sits along the car, from 0 to 1. */
  paneCentres: [0.1907, 0.5, 0.8093],
};

/** The painted ground: one 16:9 picture, with the loop centred in it. */
export const GROUND = { width: 100, height: 56.25 };

/** The tunnel on the back straight: where it starts and how long it is. */
export const TUNNEL = { from: 30, length: 20 };

export const LAP_SECONDS = 11.4;
/** Seconds between one car and the next (clears tight bends with zero corner overlap). */
export const CAR_GAP_SECONDS = LAP_SECONDS * 0.0628;

export interface TrackPoint {
  x: number;
  y: number;
  /** Direction of travel in degrees. 0 points right, 90 points down. */
  heading: number;
}

// Precomputed oval loop geometry so per-frame sampling allocates zero objects.
const STRAIGHT_X = BOARD.width - BOARD.radius * 2;
const STRAIGHT_Y = BOARD.height - BOARD.radius * 2;
const BEND = (Math.PI / 2) * BOARD.radius;
const LAP = (STRAIGHT_X + STRAIGHT_Y + BEND * 2) * 2;
const RADIUS = BOARD.radius;
const RAD_TO_DEG = 180 / Math.PI;
const HALF_PI = Math.PI / 2;

const START_X = [RADIUS, BOARD.width, BOARD.width - RADIUS, 0];
const START_Y = [0, RADIUS, BOARD.height, BOARD.height - RADIUS];
const CORNER_X = [BOARD.width - RADIUS, BOARD.width - RADIUS, RADIUS, RADIUS];
const CORNER_Y = [RADIUS, BOARD.height - RADIUS, BOARD.height - RADIUS, RADIUS];
const DIR_COS = [1, 0, -1, 0];
const DIR_SIN = [0, 1, 0, -1];
const SIDE_RAD = [0, HALF_PI, Math.PI, Math.PI * 1.5];

/**
 * Zero-allocation variant of `pointOnTrack`: writes the car's position and
 * heading after `progress` (0 to 1) of a lap directly into `out`.
 */
export function pointOnTrackInto(
  progress: number,
  out: TrackPoint
): TrackPoint {
  let left = (((progress % 1) + 1) % 1) * LAP;
  for (let side = 0; side < 4; side++) {
    const heading = side * 90;
    const straight = (side & 1) === 0 ? STRAIGHT_X : STRAIGHT_Y;
    if (left <= straight) {
      out.x = START_X[side] + DIR_COS[side] * left;
      out.y = START_Y[side] + DIR_SIN[side] * left;
      out.heading = heading;
      return out;
    }
    left -= straight;
    if (left <= BEND) {
      const swept = left / RADIUS;
      const a = SIDE_RAD[side] - HALF_PI + swept;
      out.x = CORNER_X[side] + RADIUS * Math.cos(a);
      out.y = CORNER_Y[side] + RADIUS * Math.sin(a);
      out.heading = heading + swept * RAD_TO_DEG;
      return out;
    }
    left -= BEND;
  }
  out.x = RADIUS;
  out.y = 0;
  out.heading = 0;
  return out;
}

/**
 * The spot a car has reached after `progress` (0 to 1) of a lap. This is the
 * same route `offset-path: inset(0 round 19cqw)` gives the cars: it starts
 * on the top edge just after the top-left corner and runs clockwise.
 */
export function pointOnTrack(progress: number): TrackPoint {
  return pointOnTrackInto(progress, { x: 0, y: 0, heading: 0 });
}
