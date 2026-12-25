import { createMat4, type Mat4 } from "./math3d";
import type { Jolt } from "./railMotion";
import {
  BOARD,
  CAR,
  pointOnTrackInto,
  TRAIN_SCALE,
  type TrackPoint,
  TUNNEL,
} from "./track";

// One camera for the whole piece. At rest it stands back and looks down at
// the board; seated, it is inside a coach looking across the loop. Getting on
// is a single move between the two, with nothing swapped on the way.
//
// The camera circles a point it always faces. Three things change as `zoom`
// goes from 0 to 1: the point slides from the middle of the board to the
// coach window, the camera swings round to face that window square on, and it
// comes closer until it is through the glass.

type Vec3 = [number, number, number];

export const REST = { tilt: 62, turn: -24 };
/** Distance from the middle of the board at rest. */
const REST_DISTANCE = 150 / 0.88;
/** Half the width of the view at distance 1, at rest. */
const REST_SPREAD = 1 / 3;
/** Where your head is: how far in from the outer wall, and how high. */
const SEAT = { inside: 0.42 * TRAIN_SCALE, height: 2.5 * TRAIN_SCALE };
/** Widest view when seated, as half-angles in degrees. */
const SEAT_VIEW = { across: 39, up: 33 };
/** How far you can look and lean with the pointer. */
const LEAN = { turn: 17, shift: 0.3 * TRAIN_SCALE, nod: 5 };

const RAD = Math.PI / 180;
const TAN_SEAT_ACROSS = Math.tan(SEAT_VIEW.across * RAD);
const TAN_SEAT_UP = Math.tan(SEAT_VIEW.up * RAD);
const SCRATCH_TRACK: TrackPoint = { x: 0, y: 0, heading: 0 };

/** Half the width of the view at distance 1, when seated. */
function spreadFromSeat(viewW: number, viewH: number) {
  return Math.min(TAN_SEAT_ACROSS, (TAN_SEAT_UP * viewW) / viewH);
}

/**
 * The seated view, in degrees: how much of the cabin fits across half the
 * screen, and how far you can turn. A tall phone shows less at once, so it
 * lets you turn further.
 */
export function seatedView(viewW: number, viewH: number) {
  const across = Math.atan(spreadFromSeat(viewW, viewH)) / RAD;
  return { across, turn: LEAN.turn + (SEAT_VIEW.across - across) * 0.6 };
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
/** 0 below `from`, 1 above `to`, and a soft S-curve in between. */
export const smooth = (from: number, to: number, x: number) => {
  const u = clamp((x - from) / (to - from));
  return u * u * (3 - 2 * u);
};

export interface View {
  /** Board coordinates to the screen. */
  vp: Mat4;
  eye: Vec3;
  /** Which way it faces, and from there to the right and top edges of the screen. */
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  /** 0 is standing back from the board, 1 is seated. */
  zoom: number;
}

export interface Lean {
  /** -1 is far left, 1 is far right. */
  x: number;
  /** -1 is up, 1 is down. */
  y: number;
}

export interface RidePlan {
  direction: "in" | "out";
  carIndex: number;
  windowIndex: number;
  durationSec: number;
}

export function createView(): View {
  return {
    vp: createMat4(),
    eye: [0, 0, 0],
    forward: [0, 0, -1],
    right: [1, 0, 0],
    up: [0, 1, 0],
    zoom: 0,
  };
}

/** Angle round the board the outer side of a car faces, in degrees. */
const outwardOf = (heading: number) => 180 - heading;

/** The same angle, moved by whole turns to within half a turn of `near`. */
function closest(angle: number, near: number) {
  return angle - 360 * Math.round((angle - near) / 360);
}

/**
 * How long a ride should take. The train keeps going round meanwhile, so a
 * little patience can bring the right side of the car round to the viewer and
 * save a long swing to the back.
 */
export function rideSeconds(progress: number, lapSeconds: number) {
  let bestSeconds = 1.9;
  let bestCost = Number.POSITIVE_INFINITY;
  for (let seconds = 1.9; seconds <= 3.4; seconds += 0.1) {
    const car = pointOnTrackInto(
      progress + seconds / lapSeconds,
      SCRATCH_TRACK
    );
    const swing = Math.abs(
      closest(outwardOf(car.heading), REST.turn) - REST.turn
    );
    const cost = swing / 180 + (seconds - 1.9) * 0.3;
    if (cost < bestCost) {
      bestSeconds = seconds;
      bestCost = cost;
    }
  }
  return bestSeconds;
}

/** How far zoomed in the camera is during a ride, 0 to 1. */
export function rideZoom(plan: RidePlan, elapsedSec: number) {
  const t = clamp(elapsedSec / plan.durationSec);
  return plan.direction === "in" ? easeInOut(t) : 1 - easeInOut(t);
}

/**
 * Updates `out` for this frame (zero heap allocations).
 */
export function updateView(
  out: View,
  zoom: number,
  car: TrackPoint,
  windowIndex: number,
  swingEnd: number,
  lean: Lean,
  jolt: Jolt,
  viewW: number,
  viewH: number
) {
  const heading = car.heading * RAD;
  const along = (CAR.paneCentres[windowIndex] - 0.5) * CAR.length;
  const half = CAR.width / 2;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const paneX = car.x + along * cos + half * sin;
  const paneY = car.y + along * sin - half * cos;
  const paneZ = SEAT.height;

  const slide = smooth(0, 0.62, zoom);
  const pointX = lerp(BOARD.width / 2, paneX, slide);
  const pointY = lerp(BOARD.height / 2, paneY, slide);
  const pointZ = lerp(0, paneZ, slide);

  const swing = smooth(0, 0.74, zoom);
  const seated = smooth(0.8, 1, zoom);
  const outward = closest(outwardOf(car.heading), swingEnd);
  const turn = lerp(REST.turn, outward, swing);
  const rise = lerp(90 - REST.tilt, 0, swing);

  // Distance shrinks by the same share every moment, which reads as steady
  // speed, and crosses zero at the glass.
  const past = SEAT.inside + 1.6;
  const distance =
    (REST_DISTANCE + past) * (1.6 / (REST_DISTANCE + past)) ** zoom - past;

  const seatSpread = spreadFromSeat(viewW, viewH);
  const seatAcrossDeg = Math.atan(seatSpread) / RAD;
  const seatTurn = LEAN.turn + (SEAT_VIEW.across - seatAcrossDeg) * 0.6;
  const yaw = (turn - lean.x * seatTurn * seated) * RAD;
  const pitch = (rise + lean.y * LEAN.nod * seated) * RAD + jolt.nod * seated;

  const orbit = turn * RAD;
  const tilt = rise * RAD;
  const shift = (lean.x * LEAN.shift - jolt.along) * seated;
  const aside = jolt.across * seated;
  const { eye, vp } = out;
  const cosTilt = Math.cos(tilt);
  const ex =
    pointX + cosTilt * Math.sin(orbit) * distance - cos * shift - sin * aside;
  const ey =
    pointY + cosTilt * Math.cos(orbit) * distance - sin * shift + cos * aside;
  const ez = pointZ + Math.sin(tilt) * distance + jolt.up * seated;
  eye[0] = ex;
  eye[1] = ey;
  eye[2] = ez;

  // Where it looks, and which way is right and up. The board's y runs down
  // the page, so right is up-cross-forward rather than the usual order.
  const cosPitch = Math.cos(pitch);
  const fx = -cosPitch * Math.sin(yaw);
  const fy = -cosPitch * Math.cos(yaw);
  const fz = -Math.sin(pitch);
  const flat = Math.hypot(fx, fy) || 1;
  const levelX = -fy / flat;
  const levelY = fx / flat;
  // Tipped over by the sway of the coach.
  const roll = jolt.roll * seated;
  const keep = Math.cos(roll);
  const tip = Math.sin(roll);
  const rx = levelX * keep - fz * levelY * tip;
  const ry = levelY * keep + fz * levelX * tip;
  const rz = flat * tip;
  const ux = -fz * levelY * keep - levelX * tip;
  const uy = fz * levelX * keep - levelY * tip;
  const uz = flat * keep;

  const shape = viewH / viewW;
  const spread =
    REST_SPREAD * (seatSpread / REST_SPREAD) ** smooth(0.35, 1, zoom);
  const sx = 1 / spread;
  const sy = 1 / (spread * shape);
  const near = Math.max(0.05, distance * 0.25);
  const far = 900;
  const za = (far + near) / (far - near);
  const zb = (-2 * far * near) / (far - near);

  const dotR = -(rx * ex + ry * ey + rz * ez);
  const dotU = -(ux * ex + uy * ey + uz * ez);
  const dotF = -(fx * ex + fy * ey + fz * ez);

  vp[0] = sx * rx;
  vp[4] = sx * ry;
  vp[8] = sx * rz;
  vp[12] = sx * dotR;
  vp[1] = sy * ux;
  vp[5] = sy * uy;
  vp[9] = sy * uz;
  vp[13] = sy * dotU;
  vp[2] = za * fx;
  vp[6] = za * fy;
  vp[10] = za * fz;
  vp[14] = za * dotF + zb;
  vp[3] = fx;
  vp[7] = fy;
  vp[11] = fz;
  vp[15] = dotF;

  out.forward[0] = fx;
  out.forward[1] = fy;
  out.forward[2] = fz;
  out.right[0] = rx / sx;
  out.right[1] = ry / sx;
  out.right[2] = rz / sx;
  out.up[0] = ux / sy;
  out.up[1] = uy / sy;
  out.up[2] = uz / sy;
  out.zoom = zoom;
}

/** The turn a ride should unwind against, given where its seated end is. */
export function swingEndOf(progress: number) {
  return closest(
    outwardOf(pointOnTrackInto(progress, SCRATCH_TRACK).heading),
    REST.turn
  );
}

/**
 * Looks from `dir` at `centre` in parallel lines, the way the sun does. Used
 * to draw shadow maps; `half` is how much of the board each way it covers.
 */
export function buildSunVP(
  out: Mat4,
  dir: readonly [number, number, number],
  centreX: number,
  centreY: number,
  centreZ: number,
  halfW: number,
  halfH: number,
  depth: number
) {
  const [zx, zy, zz] = dir;
  const flat = Math.hypot(zx, zy) || 1;
  const xx = -zy / flat;
  const xy = zx / flat;
  const yx = -zz * xy;
  const yy = zz * xx;
  const yz = zx * xy - zy * xx;
  const atX = -(xx * centreX + xy * centreY);
  const atY = -(yx * centreX + yy * centreY + yz * centreZ);
  const atZ = -(zx * centreX + zy * centreY + zz * centreZ);
  out.fill(0);
  out[0] = xx / halfW;
  out[4] = xy / halfW;
  out[12] = atX / halfW;
  out[1] = yx / halfH;
  out[5] = yy / halfH;
  out[9] = yz / halfH;
  out[13] = atY / halfH;
  out[2] = -zx / depth;
  out[6] = -zy / depth;
  out[10] = -zz / depth;
  out[14] = -atZ / depth;
  out[15] = 1;
}

/** How far from the tunnel, in board units, the cutaway starts to ease in. */
const CUTAWAY_REACH = 14;

/**
 * How much of the tunnel to cut away during a ride: 0 leaves it solid, 1
 * removes it. A car in the tunnel is hidden behind its wall, so the wall
 * fades while the camera passes through it, and is back once you are seated.
 */
export function tunnelCutaway(car: TrackPoint, zoom: number): number {
  // The tunnel covers the back straight (y = 0) between these two x values.
  const before = TUNNEL.from - car.x;
  const after = car.x - (TUNNEL.from + TUNNEL.length);
  const along = Math.max(0, before, after);
  const gap = Math.hypot(along, car.y) - CAR.length / 2;
  const nearness = 1 - smooth(0, CUTAWAY_REACH, gap);
  return nearness * smooth(0.1, 0.36, zoom) * (1 - smooth(0.88, 1, zoom));
}
