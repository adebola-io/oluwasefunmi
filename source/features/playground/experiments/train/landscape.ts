import type { View } from "./camera";
import { NOISE_GLSL, SHADOW_GLSL } from "./glsl";
import { loadTexture } from "./gpuTexture";
import { type FrustumPlanes, frustumIntersectsAABB, type Mat4 } from "./math3d";
import { createProgram, type ProgramOptions } from "./program";
import { type DeviceProfile, fetchModel, type Picture } from "./quality";
import type { Landscape } from "./worlds";

// The land around the loop in every world but Home.
//
// Near the track it is real ground with trees and things standing on it, made
// in Blender (worlds3d/ in the art folder) with its sunlight and shadows
// already painted in; only the shadows of the train and the tunnel are added
// here. Everything further off is one picture that goes all the way round
// (pano/ in the art folder), on the inside of a wide cylinder.
//
// All four layers (ground, things, trees, panorama) are partitioned into 16
// angular sectors with exact 3D AABBs so only the ~25% inside the camera
// frustum is submitted each frame, and the panorama draws LAST so Early-Z
// skips sky fragments behind the cabin, train, and terrain.

type Gl = WebGLRenderingContext | WebGL2RenderingContext;

/** Middle of the board, which the ground is built round. */
const CENTRE_X = 42;
const CENTRE_Y = 22;
/** How far the ground reaches. Must match EDGE in the Blender script. */
const EDGE = 108;
/** Light that 1.0 in the pictures stands for. Must match pack.mjs. */
const RANGE = 1.6;
/** The panorama: how far away it hangs, and the eye height it was drawn for. */
const WALL = 270;
const EYE = 3.5;
/** The part of the view it covers, in degrees above the horizon. */
const PICTURE = { top: 22.25, tall: 26.25 };
/** Between these distances from the middle, the ground turns into the picture. */
const FADE = [66, 101] as const;
const SECTORS = 16;
const PANORAMA_TURNS = 128; // 8 columns per sector
const PANORAMA_RISES = [-7, -4, -1, 2, 5, 8, 11, 14, 17, 20, 23, 30, 45, 65];
const HEADER = 24;
const THING_STRIDE = 12;
const TREE_FLOATS = 7;
const TWO_PI = Math.PI * 2;

const FINISH_GLSL = `
uniform vec3 uEye;
uniform vec3 uHaze;
uniform vec3 uBack;
uniform float uShow;
vec3 finish(vec3 rgb, vec3 at) {
  float far = length(at - uEye);
  rgb = mix(rgb, uHaze, 1.0 - exp(-max(far - 60.0, 0.0) * 0.0015));
  rgb *= 0.50;
  rgb = rgb * (2.51 * rgb + 0.03) / (rgb * (2.43 * rgb + 0.59) + 0.14);
  return mix(uBack, pow(clamp(rgb, 0.0, 1.0), vec3(1.0 / 2.2)), uShow);
}
vec3 light(vec3 c) {
  return c * c * ${RANGE.toFixed(2)};
}
`;

const PANORAMA_VS = `
attribute vec2 aTurn;
uniform mat4 uMvp;
varying vec2 vTurn;
void main() {
  vTurn = aTurn;
  float a = aTurn.x * 6.283185307;
  float rise = tan(radians(aTurn.y)) * ${WALL.toFixed(1)} + ${EYE.toFixed(1)};
  vec3 at = vec3(${CENTRE_X}.0 + cos(a) * ${WALL.toFixed(1)}, ${CENTRE_Y}.0 + sin(a) * ${WALL.toFixed(1)}, rise);
  gl_Position = uMvp * vec4(at, 1.0);
}
`;

const PANORAMA_GLSL = `
uniform sampler2D uPanorama;
vec3 panorama(vec2 turn) {
  return texture2D(uPanorama, vec2(turn.x, (${PICTURE.top.toFixed(2)} - turn.y) / ${PICTURE.tall.toFixed(2)})).rgb;
}
`;

// Above the top of the picture the sky carries on, in the picture's own colour.
const PANORAMA_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uBack;
uniform float uShow;
varying vec2 vTurn;
${PANORAMA_GLSL}
void main() {
  vec3 c = panorama(vTurn);
  float over = smoothstep(${(PICTURE.top - 3.5).toFixed(2)}, ${(PICTURE.top - 0.4).toFixed(2)}, vTurn.y);
  if (over > 0.0) {
#ifdef WEBGL2
    // Single mipmapped sky fetch replaces 7-tap blur loop.
    vec3 sky = textureLod(uPanorama, vec2(vTurn.x, ${(0.5 / PICTURE.tall).toFixed(5)}), 3.5).rgb;
#else
    vec3 sky = (
      panorama(vec2(vTurn.x - 0.022, ${(PICTURE.top - 0.5).toFixed(2)})) +
      panorama(vec2(vTurn.x, ${(PICTURE.top - 0.5).toFixed(2)})) +
      panorama(vec2(vTurn.x + 0.022, ${(PICTURE.top - 0.5).toFixed(2)}))
    ) / 3.0;
#endif
    sky *= mix(vec3(1.0), vec3(0.72, 0.84, 0.93), clamp((vTurn.y - 20.0) / 40.0, 0.0, 1.0));
    c = mix(c, sky, over);
  }
  gl_FragColor = vec4(mix(uBack, c, uShow), 1.0);
}
`;

const GROUND_VS = `
attribute vec2 aGrid;
attribute float aHeight;
uniform mat4 uMvp;
uniform mat4 uLightVP;
uniform vec2 uHeights;
varying vec2 vUv;
varying vec3 vAt;
varying vec4 vShadowPos;
void main() {
  vUv = aGrid;
  float r = 60.0 * aGrid.y / (1.0 - ${(1 - 60 / EDGE).toFixed(8)} * aGrid.y);
  float a = aGrid.x * 6.283185307;
  vAt = vec3(${CENTRE_X}.0 + r * cos(a), ${CENTRE_Y}.0 + r * sin(a), mix(uHeights.x, uHeights.y, aHeight));
  vShadowPos = uLightVP * vec4(vAt + vec3(0.0, 0.0, 0.06), 1.0);
  gl_Position = uMvp * vec4(vAt, 1.0);
}
`;

const GROUND_FS = `
precision highp float;
uniform sampler2D uTex;
uniform vec3 uShade;
uniform vec3 uTint;
uniform float uGrassy;
uniform sampler2D uDetail;
varying vec2 vUv;
varying vec3 vAt;
varying vec4 vShadowPos;
${PANORAMA_GLSL}
${NOISE_GLSL}
${SHADOW_GLSL}
${FINISH_GLSL}
void main() {
  vec3 c = light(texture2D(uTex, vec2(vUv.x, 1.0 - vUv.y)).rgb);
  // Blades of grass and single stones, finer than the picture can hold.
  vec2 q = abs(vAt.xy - vec2(${CENTRE_X}.0, ${CENTRE_Y}.0)) - vec2(23.0, 3.0);
  float track = abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 19.0);
  float stones = 0.0;
  if (track < 5.8) {
    stones = 1.0 - smoothstep(3.5, 4.7, track + (noise2(vAt.xy * 1.9) - 0.5) * 1.1);
  }
  float blades = texture2D(uDetail, vAt.xy * ${(1 / 3.1).toFixed(6)}).r * 2.0;
#ifdef QUALITY_LOW
  vec3 toEye = vAt - uEye;
  if (dot(toEye, toEye) < 1600.0) {
    blades *= mix(1.0, texture2D(uDetail, vec2(vAt.y, -vAt.x) * ${(1 / 11.3).toFixed(6)} + 0.37).r * 2.0, 0.6);
  }
#else
  blades *= mix(1.0, texture2D(uDetail, vec2(vAt.y, -vAt.x) * ${(1 / 11.3).toFixed(6)} + 0.37).r * 2.0, 0.6);
#endif
  vec3 grass = blades * mix(vec3(0.90, 1.04, 0.86), vec3(1.10, 1.01, 0.96), clamp(blades - 0.5, 0.0, 1.0));
  grass = mix(vec3(blades), grass, uGrassy);
  if (stones > 0.001) {
    c *= mix(grass, vec3(texture2D(uDetail, vAt.xy * ${(1 / 2.7).toFixed(6)}).g * 2.0), stones);
  } else {
    c *= grass;
  }
  c *= mix(uShade, vec3(1.0), sampleShadow(vShadowPos)) * uTint;
  vec3 rgb = finish(c, vAt);

  // Towards its edge the ground becomes the picture that stands behind it.
  vec2 out_ = vAt.xy - vec2(${CENTRE_X}.0, ${CENTRE_Y}.0);
  if (dot(out_, out_) > 3364.0) {
    float fade = smoothstep(${FADE[0]}.0, ${FADE[1]}.0, length(out_) + (noise2(vAt.xy * 0.16) - 0.5) * 16.0);
    if (fade > 0.0) {
      vec3 ray = vAt - uEye;
      vec2 from = uEye.xy - vec2(${CENTRE_X}.0, ${CENTRE_Y}.0);
      float a = dot(ray.xy, ray.xy);
      float b = dot(from, ray.xy);
      float far = (-b + sqrt(max(b * b - a * (dot(from, from) - ${(WALL * WALL).toFixed(1)}), 0.0))) / a;
      vec3 hit = vec3(from, uEye.z) + ray * far;
      // Measured from this spot's own bearing, so it never jumps at a full turn.
      float turn = vUv.x + fract(atan(hit.y, hit.x) / 6.283185307 - vUv.x + 0.5) - 0.5;
      float rise = degrees(atan(hit.z - ${EYE.toFixed(1)}, ${WALL.toFixed(1)}));
      vec3 behind = panorama(vec2(turn, max(rise, ${(PICTURE.top - PICTURE.tall + 0.2).toFixed(2)})));
      rgb = mix(rgb, mix(uBack, behind, uShow), fade);
    }
  }
  gl_FragColor = vec4(rgb, 1.0);
}
`;

const THING_VS = `
attribute vec3 aPos;
attribute vec2 aUv;
uniform mat4 uMvp;
uniform mat4 uLightVP;
varying vec2 vUv;
varying vec3 vAt;
varying vec4 vShadowPos;
void main() {
  vAt = vec3(${CENTRE_X - 80}.0, ${CENTRE_Y - 80}.0, -10.0) + aPos * 160.0;
  vUv = aUv;
  vShadowPos = uLightVP * vec4(vAt + vec3(0.0, 0.0, 0.06), 1.0);
  gl_Position = uMvp * vec4(vAt, 1.0);
}
`;

const THING_FS = `
precision highp float;
uniform sampler2D uTex;
uniform vec3 uShade;
uniform vec3 uGain;
varying vec2 vUv;
varying vec3 vAt;
varying vec4 vShadowPos;
${SHADOW_GLSL}
${FINISH_GLSL}
void main() {
  // Painted wood and stone, brought down to sit with the panorama.
  vec3 c = pow(light(texture2D(uTex, vUv).rgb), vec3(1.22)) * uGain * mix(uShade, vec3(1.0), sampleShadow(vShadowPos));
  gl_FragColor = vec4(finish(c, vAt), 1.0);
}
`;

// Each tree is a picture that always faces you, taken from the side you are
// on: eight sides were drawn, and the two nearest are mixed.
const TREE_VS = `
attribute vec3 aBase;
attribute vec2 aSize;
attribute vec2 aCorner;
uniform mat4 uMvp;
uniform vec3 uEye;
uniform float uScatter;
varying vec2 vUv;
varying float vNext;
varying float vMix;
varying vec3 vAt;
void main() {
  vec2 to = uEye.xy - aBase.xy;
  float own = fract(sin(dot(aBase.xy, vec2(12.99, 78.23))) * 43.7) * uScatter;
  float turn = fract(atan(to.y, to.x) / 6.283185307 + 1.0 + own) * 8.0;
  float side = floor(turn);
  vMix = smoothstep(0.2, 0.8, turn - side);
  vec2 right = normalize(vec2(-to.y, to.x));
  float tall = aSize.x * 1.06;
  vAt = aBase + vec3(right * (aCorner.x - 0.5) * tall * 0.5, (aCorner.y * 1.06 - 0.03) * aSize.x);
  float row = (aSize.y + 1.0 - aCorner.y) / 3.0;
  // Kept just inside its own square, so no neighbour shows at the edge.
  float inset = mix(0.01, 0.99, aCorner.x);
  vUv = vec2((side + inset) / 8.0, row);
  vNext = (mod(side + 1.0, 8.0) + inset) / 8.0;
  gl_Position = uMvp * vec4(vAt, 1.0);
}
`;

const TREE_FS = `
precision highp float;
uniform sampler2D uTex;
varying vec2 vUv;
varying float vNext;
varying float vMix;
varying vec3 vAt;
uniform vec3 uGain;
${FINISH_GLSL}
void main() {
  vec4 c;
  if (vMix <= 0.001) {
    c = texture2D(uTex, vUv);
  } else if (vMix >= 0.999) {
    c = texture2D(uTex, vec2(vNext, vUv.y));
  } else {
    c = mix(texture2D(uTex, vUv), texture2D(uTex, vec2(vNext, vUv.y)), vMix);
  }
  // Distant trees lose their thin needles as they shrink; thicken them back.
  float alpha = clamp(c.a * 1.45, 0.0, 1.0);
#ifdef NO_MSAA
  if (alpha < 0.36) discard;
#else
  if (alpha < 0.12) discard;
#endif
  gl_FragColor = vec4(finish(light(c.rgb) * uGain, vAt), alpha);
}
`;

interface SectorTable {
  offsets: Int32Array;
  counts: Int32Array;
  /** 6 floats per sector: minX, minY, minZ, maxX, maxY, maxZ. */
  bounds: Float32Array;
}

const WALL_VERTS_PER_SECTOR =
  (PANORAMA_TURNS / SECTORS) * (PANORAMA_RISES.length - 1) * 6;
const WALL_COUNT = WALL_VERTS_PER_SECTOR * SECTORS;

interface BuiltWall {
  data: Float32Array;
  sectors: SectorTable;
}

interface BuiltThings {
  sorted: Uint8Array;
  sectors: SectorTable;
}

interface BuiltTrees {
  forest: Float32Array;
  sectors: SectorTable;
}

/** Builds the panorama cylinder partitioned into 16 contiguous angular sectors. */
function buildWall(): BuiltWall {
  const wall = new Float32Array(WALL_COUNT * 2);
  const offsets = new Int32Array(SECTORS);
  const counts = new Int32Array(SECTORS);
  const bounds = new Float32Array(SECTORS * 6);
  const colsPerSector = PANORAMA_TURNS / SECTORS;
  const minZ = Math.tan((PANORAMA_RISES[0] * Math.PI) / 180) * WALL + EYE - 2;
  const maxZ =
    Math.tan((PANORAMA_RISES[PANORAMA_RISES.length - 1] * Math.PI) / 180) *
      WALL +
    EYE +
    2;

  let at = 0;
  for (let s = 0; s < SECTORS; s++) {
    offsets[s] = s * WALL_VERTS_PER_SECTOR;
    counts[s] = WALL_VERTS_PER_SECTOR;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;

    const colStart = s * colsPerSector;
    for (let c = 0; c <= colsPerSector; c++) {
      const a = ((colStart + c) / PANORAMA_TURNS) * TWO_PI;
      const px = CENTRE_X + Math.cos(a) * WALL;
      const py = CENTRE_Y + Math.sin(a) * WALL;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const b = s * 6;
    bounds[b] = minX - 2;
    bounds[b + 1] = minY - 2;
    bounds[b + 2] = minZ;
    bounds[b + 3] = maxX + 2;
    bounds[b + 4] = maxY + 2;
    bounds[b + 5] = maxZ;

    for (let c = 0; c < colsPerSector; c++) {
      const i = colStart + c;
      const left = i / PANORAMA_TURNS;
      const right = (i + 1) / PANORAMA_TURNS;
      for (let k = 0; k < PANORAMA_RISES.length - 1; k++) {
        const low = PANORAMA_RISES[k];
        const high = PANORAMA_RISES[k + 1];
        wall[at++] = left;
        wall[at++] = low;
        wall[at++] = right;
        wall[at++] = low;
        wall[at++] = right;
        wall[at++] = high;
        wall[at++] = left;
        wall[at++] = low;
        wall[at++] = right;
        wall[at++] = high;
        wall[at++] = left;
        wall[at++] = high;
      }
    }
  }
  return { data: wall, sectors: { offsets, counts, bounds } };
}

function sectorForAngle(dx: number, dy: number): number {
  let a = Math.atan2(dy, dx);
  if (a < 0) a += TWO_PI;
  const s = Math.floor((a / TWO_PI) * SECTORS);
  return s >= SECTORS ? SECTORS - 1 : s;
}

/** Sorts trackside thing triangles into 16 angular sectors with conservative 3D AABBs. */
function buildThingSectors(
  rawBytes: Uint8Array,
  thingCount: number
): BuiltThings {
  const triCount = (thingCount / 3) | 0;
  const u16 = new Uint16Array(
    rawBytes.buffer,
    rawBytes.byteOffset,
    thingCount * 6
  );
  const triSector = new Uint8Array(triCount);
  const counts = new Int32Array(SECTORS);
  const bounds = new Float32Array(SECTORS * 6);
  for (let s = 0; s < SECTORS; s++) {
    const b = s * 6;
    bounds[b] = Number.POSITIVE_INFINITY;
    bounds[b + 1] = Number.POSITIVE_INFINITY;
    bounds[b + 2] = Number.POSITIVE_INFINITY;
    bounds[b + 3] = Number.NEGATIVE_INFINITY;
    bounds[b + 4] = Number.NEGATIVE_INFINITY;
    bounds[b + 5] = Number.NEGATIVE_INFINITY;
  }

  const inv65535 = 160 / 65535;
  const ox = CENTRE_X - 80;
  const oy = CENTRE_Y - 80;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 18;
    const x0 = ox + u16[i0] * inv65535;
    const y0 = oy + u16[i0 + 1] * inv65535;
    const z0 = -10 + u16[i0 + 2] * inv65535;
    const x1 = ox + u16[i0 + 6] * inv65535;
    const y1 = oy + u16[i0 + 7] * inv65535;
    const z1 = -10 + u16[i0 + 8] * inv65535;
    const x2 = ox + u16[i0 + 12] * inv65535;
    const y2 = oy + u16[i0 + 13] * inv65535;
    const z2 = -10 + u16[i0 + 14] * inv65535;

    const cx = (x0 + x1 + x2) * (1 / 3) - CENTRE_X;
    const cy = (y0 + y1 + y2) * (1 / 3) - CENTRE_Y;
    const s = sectorForAngle(cx, cy);
    triSector[t] = s;
    counts[s] += 3;

    const b = s * 6;
    const minX = x0 < x1 ? (x0 < x2 ? x0 : x2) : x1 < x2 ? x1 : x2;
    const minY = y0 < y1 ? (y0 < y2 ? y0 : y2) : y1 < y2 ? y1 : y2;
    const minZ = z0 < z1 ? (z0 < z2 ? z0 : z2) : z1 < z2 ? z1 : z2;
    const maxX = x0 > x1 ? (x0 > x2 ? x0 : x2) : x1 > x2 ? x1 : x2;
    const maxY = y0 > y1 ? (y0 > y2 ? y0 : y2) : y1 > y2 ? y1 : y2;
    const maxZ = z0 > z1 ? (z0 > z2 ? z0 : z2) : z1 > z2 ? z1 : z2;
    if (minX < bounds[b]) bounds[b] = minX;
    if (minY < bounds[b + 1]) bounds[b + 1] = minY;
    if (minZ < bounds[b + 2]) bounds[b + 2] = minZ;
    if (maxX > bounds[b + 3]) bounds[b + 3] = maxX;
    if (maxY > bounds[b + 4]) bounds[b + 4] = maxY;
    if (maxZ > bounds[b + 5]) bounds[b + 5] = maxZ;
  }

  const offsets = new Int32Array(SECTORS);
  const writeVert = new Int32Array(SECTORS);
  let cursor = 0;
  for (let s = 0; s < SECTORS; s++) {
    offsets[s] = cursor;
    writeVert[s] = cursor;
    cursor += counts[s];
  }

  // Copied four bytes at a time: City has enough triangles to drop a frame.
  const sorted = new Uint8Array(thingCount * THING_STRIDE);
  const cornerWords = THING_STRIDE / 4;
  const from = new Uint32Array(
    rawBytes.buffer,
    rawBytes.byteOffset,
    thingCount * cornerWords
  );
  const to = new Uint32Array(sorted.buffer);
  for (let t = 0; t < triCount; t++) {
    const s = triSector[t];
    const dst = writeVert[s] * cornerWords;
    const src = t * cornerWords * 3;
    for (let k = 0; k < cornerWords * 3; k++) to[dst + k] = from[src + k];
    writeVert[s] += 3;
  }

  return { sorted, sectors: { offsets, counts, bounds } };
}

/** Sorts tree billboards into 16 angular sectors with conservative 3D AABBs. */
function buildTreeSectors(spots: Float32Array, treeCount: number): BuiltTrees {
  const treeSector = new Uint8Array(treeCount);
  const counts = new Int32Array(SECTORS);
  const bounds = new Float32Array(SECTORS * 6);
  for (let s = 0; s < SECTORS; s++) {
    const b = s * 6;
    bounds[b] = Number.POSITIVE_INFINITY;
    bounds[b + 1] = Number.POSITIVE_INFINITY;
    bounds[b + 2] = Number.POSITIVE_INFINITY;
    bounds[b + 3] = Number.NEGATIVE_INFINITY;
    bounds[b + 4] = Number.NEGATIVE_INFINITY;
    bounds[b + 5] = Number.NEGATIVE_INFINITY;
  }

  for (let i = 0; i < treeCount; i++) {
    const o = i * 5;
    const bx = spots[o];
    const by = spots[o + 1];
    const bz = spots[o + 2];
    const sz = spots[o + 3];
    const r = sz * 0.3;
    const h = sz * 1.1;
    const s = sectorForAngle(bx - CENTRE_X, by - CENTRE_Y);
    treeSector[i] = s;
    counts[s]++;
    const b = s * 6;
    if (bx - r < bounds[b]) bounds[b] = bx - r;
    if (by - r < bounds[b + 1]) bounds[b + 1] = by - r;
    if (bz - 0.5 < bounds[b + 2]) bounds[b + 2] = bz - 0.5;
    if (bx + r > bounds[b + 3]) bounds[b + 3] = bx + r;
    if (by + r > bounds[b + 4]) bounds[b + 4] = by + r;
    if (bz + h > bounds[b + 5]) bounds[b + 5] = bz + h;
  }

  const offsets = new Int32Array(SECTORS);
  const writeIdx = new Int32Array(SECTORS);
  let cursor = 0;
  for (let s = 0; s < SECTORS; s++) {
    offsets[s] = cursor;
    writeIdx[s] = cursor;
    cursor += counts[s];
  }

  const forest = new Float32Array(treeCount * 4 * TREE_FLOATS);
  for (let i = 0; i < treeCount; i++) {
    const s = treeSector[i];
    const dstTree = writeIdx[s]++;
    const srcO = i * 5;
    const bx = spots[srcO];
    const by = spots[srcO + 1];
    const bz = spots[srcO + 2];
    const s0 = spots[srcO + 3];
    const s1 = spots[srcO + 4];
    for (let c = 0; c < 4; c++) {
      const d = (dstTree * 4 + c) * TREE_FLOATS;
      forest[d] = bx;
      forest[d + 1] = by;
      forest[d + 2] = bz;
      forest[d + 3] = s0;
      forest[d + 4] = s1;
      forest[d + 5] = c & 1;
      forest[d + 6] = (c >> 1) & 1;
    }
  }

  return { forest, sectors: { offsets, counts, bounds } };
}

interface PanoramaPass {
  program: WebGLProgram;
  aTurn: number;
  uMvp: WebGLUniformLocation | null;
  uBack: WebGLUniformLocation | null;
  uShow: WebGLUniformLocation | null;
  uPanorama: WebGLUniformLocation | null;
}

interface GroundPass {
  program: WebGLProgram;
  aGrid: number;
  aHeight: number;
  uMvp: WebGLUniformLocation | null;
  uLightVP: WebGLUniformLocation | null;
  uHeights: WebGLUniformLocation | null;
  uEye: WebGLUniformLocation | null;
  uHaze: WebGLUniformLocation | null;
  uBack: WebGLUniformLocation | null;
  uShow: WebGLUniformLocation | null;
  uTex: WebGLUniformLocation | null;
  uShadowMap: WebGLUniformLocation | null;
  uShade: WebGLUniformLocation | null;
  uPanorama: WebGLUniformLocation | null;
  uDetail: WebGLUniformLocation | null;
  uTint: WebGLUniformLocation | null;
  uGrassy: WebGLUniformLocation | null;
}

interface ThingPass {
  program: WebGLProgram;
  aPos: number;
  aUv: number;
  uMvp: WebGLUniformLocation | null;
  uLightVP: WebGLUniformLocation | null;
  uEye: WebGLUniformLocation | null;
  uHaze: WebGLUniformLocation | null;
  uBack: WebGLUniformLocation | null;
  uShow: WebGLUniformLocation | null;
  uTex: WebGLUniformLocation | null;
  uShadowMap: WebGLUniformLocation | null;
  uShade: WebGLUniformLocation | null;
  uGain: WebGLUniformLocation | null;
}

interface TreePass {
  program: WebGLProgram;
  aBase: number;
  aSize: number;
  aCorner: number;
  uMvp: WebGLUniformLocation | null;
  uEye: WebGLUniformLocation | null;
  uHaze: WebGLUniformLocation | null;
  uBack: WebGLUniformLocation | null;
  uShow: WebGLUniformLocation | null;
  uTex: WebGLUniformLocation | null;
  uGain: WebGLUniformLocation | null;
  uScatter: WebGLUniformLocation | null;
}

interface Loaded {
  ground: WebGLTexture;
  trees: WebGLTexture;
  paint: WebGLTexture;
  detail: WebGLTexture;
  panorama: WebGLTexture;
  heights: WebGLBuffer;
  things: WebGLBuffer;
  thingCount: number;
  thingSectors: SectorTable;
  forest: WebGLBuffer | null;
  treeCount: number;
  treeSectors: SectorTable | null;
  groundVao: WebGLVertexArrayObject | null;
  thingVao: WebGLVertexArrayObject | null;
  treeVao: WebGLVertexArrayObject | null;
  low: number;
  high: number;
}

export interface LandscapeFrame {
  view: View;
  frustum: FrustumPlanes;
  shadow: WebGLTexture | null;
  lightVP: Mat4;
  /** 1 shows the land; 0 hides it in the page's own dark. */
  show: number;
}

/** Draws landscapes, and keeps only the ones in use on the GPU. */
export class LandscapeRenderer {
  private panorama: PanoramaPass;
  private ground: GroundPass;
  private thing: ThingPass;
  private tree: TreePass;
  private wall: WebGLBuffer | null;
  private wallVao: WebGLVertexArrayObject | null = null;
  private wallSectors: SectorTable;
  /**
   * Shared polar grid UVs + radial-band & angular-sector index buffer reused
   * across ALL landscapes (1 inner disk + 16 mid wedges + 16 outer wedges = 33 chunks).
   */
  private sharedGrid: WebGLBuffer | null = null;
  private gridIndex: WebGLBuffer | null = null;
  private gridSpokes = 0;
  private gridRings = 0;
  private gridChunkCount = 0;
  private gridChunkOffsets = new Int32Array(1 + SECTORS * 2);
  private gridChunkCounts = new Int32Array(1 + SECTORS * 2);
  private gridChunkXY = new Float32Array((1 + SECTORS * 2) * 4);
  /** Incremented whenever a new landscape finishes uploading so paused frames refresh. */
  readyVersion = 0;
  private treeIndex: WebGLBuffer | null = null;
  private treeIndexCap = 0;
  private loaded = new Map<string, Loaded>();
  private loading = new Map<string, Promise<boolean>>();
  private destroyed = false;
  private isWebGL2: boolean;
  private profile: DeviceProfile;

  constructor(
    private gl: Gl,
    programOpts: ProgramOptions,
    profile: DeviceProfile,
    private maxAniso: number
  ) {
    this.isWebGL2 = programOpts.isWebGL2;
    this.profile = profile;

    const pProg = createProgram(gl, PANORAMA_VS, PANORAMA_FS, programOpts);
    this.panorama = {
      program: pProg,
      aTurn: gl.getAttribLocation(pProg, "aTurn"),
      uMvp: gl.getUniformLocation(pProg, "uMvp"),
      uBack: gl.getUniformLocation(pProg, "uBack"),
      uShow: gl.getUniformLocation(pProg, "uShow"),
      uPanorama: gl.getUniformLocation(pProg, "uPanorama"),
    };

    const gProg = createProgram(gl, GROUND_VS, GROUND_FS, programOpts);
    this.ground = {
      program: gProg,
      aGrid: gl.getAttribLocation(gProg, "aGrid"),
      aHeight: gl.getAttribLocation(gProg, "aHeight"),
      uMvp: gl.getUniformLocation(gProg, "uMvp"),
      uLightVP: gl.getUniformLocation(gProg, "uLightVP"),
      uHeights: gl.getUniformLocation(gProg, "uHeights"),
      uEye: gl.getUniformLocation(gProg, "uEye"),
      uHaze: gl.getUniformLocation(gProg, "uHaze"),
      uBack: gl.getUniformLocation(gProg, "uBack"),
      uShow: gl.getUniformLocation(gProg, "uShow"),
      uTex: gl.getUniformLocation(gProg, "uTex"),
      uShadowMap: gl.getUniformLocation(gProg, "uShadowMap"),
      uShade: gl.getUniformLocation(gProg, "uShade"),
      uPanorama: gl.getUniformLocation(gProg, "uPanorama"),
      uDetail: gl.getUniformLocation(gProg, "uDetail"),
      uTint: gl.getUniformLocation(gProg, "uTint"),
      uGrassy: gl.getUniformLocation(gProg, "uGrassy"),
    };

    const thProg = createProgram(gl, THING_VS, THING_FS, programOpts);
    this.thing = {
      program: thProg,
      aPos: gl.getAttribLocation(thProg, "aPos"),
      aUv: gl.getAttribLocation(thProg, "aUv"),
      uMvp: gl.getUniformLocation(thProg, "uMvp"),
      uLightVP: gl.getUniformLocation(thProg, "uLightVP"),
      uEye: gl.getUniformLocation(thProg, "uEye"),
      uHaze: gl.getUniformLocation(thProg, "uHaze"),
      uBack: gl.getUniformLocation(thProg, "uBack"),
      uShow: gl.getUniformLocation(thProg, "uShow"),
      uTex: gl.getUniformLocation(thProg, "uTex"),
      uShadowMap: gl.getUniformLocation(thProg, "uShadowMap"),
      uShade: gl.getUniformLocation(thProg, "uShade"),
      uGain: gl.getUniformLocation(thProg, "uGain"),
    };

    const trProg = createProgram(gl, TREE_VS, TREE_FS, programOpts);
    this.tree = {
      program: trProg,
      aBase: gl.getAttribLocation(trProg, "aBase"),
      aSize: gl.getAttribLocation(trProg, "aSize"),
      aCorner: gl.getAttribLocation(trProg, "aCorner"),
      uMvp: gl.getUniformLocation(trProg, "uMvp"),
      uEye: gl.getUniformLocation(trProg, "uEye"),
      uHaze: gl.getUniformLocation(trProg, "uHaze"),
      uBack: gl.getUniformLocation(trProg, "uBack"),
      uShow: gl.getUniformLocation(trProg, "uShow"),
      uTex: gl.getUniformLocation(trProg, "uTex"),
      uGain: gl.getUniformLocation(trProg, "uGain"),
      uScatter: gl.getUniformLocation(trProg, "uScatter"),
    };

    const builtWall = buildWall();
    this.wall = this.upload(builtWall.data);
    this.wallSectors = builtWall.sectors;
    if (this.isWebGL2 && this.wall) {
      const gl2 = gl as WebGL2RenderingContext;
      this.wallVao = gl2.createVertexArray();
      gl2.bindVertexArray(this.wallVao);
      gl2.bindBuffer(gl2.ARRAY_BUFFER, this.wall);
      gl2.enableVertexAttribArray(this.panorama.aTurn);
      gl2.vertexAttribPointer(this.panorama.aTurn, 2, gl2.FLOAT, false, 0, 0);
      gl2.bindVertexArray(null);
    }
  }

  private upload(data: ArrayBufferView, isIndex = false): WebGLBuffer {
    const gl = this.gl;
    const target = isIndex ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
    const buffer = gl.createBuffer()!;
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return buffer;
  }

  isReady(id: string) {
    return this.loaded.has(id);
  }

  load(id: string, land: Landscape): Promise<boolean> {
    if (this.loaded.has(id)) return Promise.resolve(true);
    let job = this.loading.get(id);
    if (!job) {
      job = this.fetchAll(id, land).catch(() => false);
      this.loading.set(id, job);
      void job.then(() => this.loading.delete(id));
    }
    return job;
  }

  private async fetchAll(id: string, land: Landscape) {
    const { gl, isWebGL2, maxAniso, profile } = this;
    const caps = profile.texCaps;
    const rgbFormat = profile.useRgb565
      ? ("rgb565" as const)
      : ("rgba" as const);
    const serialized = profile.serializeTextureUploads;

    const picture = (
      { full, small }: Picture,
      repeats: boolean | "x",
      maxSize: readonly [number, number],
      format: "rgba" | "rgb565" | "rg8",
      aniso = 1,
      hasAlpha = false
    ) =>
      loadTexture(gl, isWebGL2, profile.useSmallAssets ? small : full, {
        repeats,
        mipmaps: true,
        maxAniso: aniso,
        maxWidth: maxSize[0],
        maxHeight: maxSize[1],
        format,
        serialized,
        hasAlpha,
      });

    const [model, ...pictures] = await Promise.all([
      fetchModel(land.model),
      picture(land.ground, "x", caps.ground, rgbFormat, maxAniso),
      picture(land.trees, false, caps.trees, "rgba", 1, true),
      picture(land.things, false, caps.things, rgbFormat),
      picture(land.detail, true, caps.detail, "rg8", maxAniso),
      picture(land.panorama, "x", caps.panorama, "rgba"),
    ]);
    const [ground, trees, paint, detail, panorama] = pictures;
    if (this.destroyed || !ground || !trees || !paint || !detail || !panorama) {
      for (const tex of pictures) if (tex) gl.deleteTexture(tex);
      return false;
    }

    const [spokes, rings, treeCount, thingCount] = new Uint32Array(model, 0, 4);
    const [low, high] = new Float32Array(model, 16, 2);
    const treesAt = HEADER + thingCount * THING_STRIDE;
    const heightsAt = treesAt + treeCount * 20;
    const across = spokes + 1;
    this.buildShared(spokes, rings, treeCount);

    const heightsBuf = this.upload(
      new Uint16Array(model, heightsAt, across * rings)
    );

    const rawThings = new Uint8Array(model, HEADER, thingCount * THING_STRIDE);
    const { sorted: sortedThings, sectors: thingSectors } = buildThingSectors(
      rawThings,
      thingCount
    );
    const thingsBuf = this.upload(sortedThings);

    let forestBuf: WebGLBuffer | null = null;
    let treeSectors: SectorTable | null = null;
    if (treeCount > 0) {
      const spots = new Float32Array(model, treesAt, treeCount * 5);
      const builtTrees = buildTreeSectors(spots, treeCount);
      forestBuf = this.upload(builtTrees.forest);
      treeSectors = builtTrees.sectors;
    }

    let groundVao: WebGLVertexArrayObject | null = null;
    let thingVao: WebGLVertexArrayObject | null = null;
    let treeVao: WebGLVertexArrayObject | null = null;
    if (isWebGL2) {
      const gl2 = gl as WebGL2RenderingContext;

      groundVao = gl2.createVertexArray();
      gl2.bindVertexArray(groundVao);
      gl2.bindBuffer(gl2.ARRAY_BUFFER, this.sharedGrid);
      gl2.enableVertexAttribArray(this.ground.aGrid);
      gl2.vertexAttribPointer(this.ground.aGrid, 2, gl2.FLOAT, false, 0, 0);
      gl2.bindBuffer(gl2.ARRAY_BUFFER, heightsBuf);
      gl2.enableVertexAttribArray(this.ground.aHeight);
      gl2.vertexAttribPointer(
        this.ground.aHeight,
        1,
        gl2.UNSIGNED_SHORT,
        true,
        0,
        0
      );
      gl2.bindBuffer(gl2.ELEMENT_ARRAY_BUFFER, this.gridIndex);

      thingVao = gl2.createVertexArray();
      gl2.bindVertexArray(thingVao);
      gl2.bindBuffer(gl2.ARRAY_BUFFER, thingsBuf);
      gl2.enableVertexAttribArray(this.thing.aPos);
      gl2.vertexAttribPointer(
        this.thing.aPos,
        3,
        gl2.UNSIGNED_SHORT,
        true,
        THING_STRIDE,
        0
      );
      gl2.enableVertexAttribArray(this.thing.aUv);
      gl2.vertexAttribPointer(
        this.thing.aUv,
        2,
        gl2.UNSIGNED_SHORT,
        true,
        THING_STRIDE,
        8
      );

      if (forestBuf) {
        treeVao = gl2.createVertexArray();
        gl2.bindVertexArray(treeVao);
        gl2.bindBuffer(gl2.ARRAY_BUFFER, forestBuf);
        gl2.enableVertexAttribArray(this.tree.aBase);
        gl2.vertexAttribPointer(
          this.tree.aBase,
          3,
          gl2.FLOAT,
          false,
          TREE_FLOATS * 4,
          0
        );
        gl2.enableVertexAttribArray(this.tree.aSize);
        gl2.vertexAttribPointer(
          this.tree.aSize,
          2,
          gl2.FLOAT,
          false,
          TREE_FLOATS * 4,
          12
        );
        gl2.enableVertexAttribArray(this.tree.aCorner);
        gl2.vertexAttribPointer(
          this.tree.aCorner,
          2,
          gl2.FLOAT,
          false,
          TREE_FLOATS * 4,
          20
        );
        gl2.bindBuffer(gl2.ELEMENT_ARRAY_BUFFER, this.treeIndex);
      }
      gl2.bindVertexArray(null);
    }

    this.loaded.set(id, {
      ground,
      trees,
      paint,
      detail,
      panorama,
      heights: heightsBuf,
      things: thingsBuf,
      thingCount,
      thingSectors,
      forest: forestBuf,
      treeCount,
      treeSectors,
      groundVao,
      thingVao,
      treeVao,
      low,
      high,
    });
    this.readyVersion++;
    return true;
  }

  /**
   * Every landscape shares the exact same polar grid UVs and sector-ordered
   * triangle indices, saving ~287 KB of duplicate VBOs per world.
   */
  private buildShared(spokes: number, rings: number, treeCount: number) {
    const across = spokes + 1;
    if (
      !this.sharedGrid ||
      this.gridSpokes !== spokes ||
      this.gridRings !== rings
    ) {
      if (this.sharedGrid) this.gl.deleteBuffer(this.sharedGrid);
      if (this.gridIndex) this.gl.deleteBuffer(this.gridIndex);

      const grid = new Float32Array(across * rings * 2);
      const invRings = 1 / (rings - 1);
      const invSpokes = 1 / spokes;
      for (let r = 0; r < rings; r++) {
        const rv = r * invRings;
        const row = r * across;
        for (let s = 0; s < across; s++) {
          const i = (row + s) * 2;
          grid[i] = s * invSpokes;
          grid[i + 1] = rv;
        }
      }
      this.sharedGrid = this.upload(grid);

      // Partition ground into 1 inner disk + 16 mid wedges + 16 outer wedges
      // so wedges outside the camera frustum don't touch CENTRE and cull cleanly!
      const step = this.profile.groundStep;
      const ringRadius = (ring: number) => {
        const v = ring / (rings - 1);
        return (60 * v) / (1 - (1 - 60 / EDGE) * v);
      };
      const ringMid1 = Math.min(rings - 1, Math.floor(24 / step) * step);
      const ringMid2 = Math.min(rings - 1, Math.floor(60 / step) * step);
      const index: number[] = [];
      let chunk = 0;

      const emitRegion = (
        rStart: number,
        rEnd: number,
        sStart: number,
        sEnd: number
      ) => {
        this.gridChunkOffsets[chunk] = index.length;
        for (let ring = rStart; ring < rEnd; ring += step) {
          const next = Math.min(ring + step, rEnd) * across;
          const row = ring * across;
          for (let spoke = sStart; spoke < sEnd; spoke += step) {
            const nextSpoke = Math.min(spoke + step, sEnd);
            const a = row + spoke;
            const b = next + spoke;
            const c = next + nextSpoke;
            const d = row + nextSpoke;
            index.push(a, b, c, a, c, d);
          }
        }
        this.gridChunkCounts[chunk] =
          index.length - this.gridChunkOffsets[chunk];
      };

      // Chunk 0: inner central disk (0..ringMid1)
      emitRegion(0, ringMid1, 0, spokes);
      const rInner = ringRadius(ringMid1) + 2;
      this.gridChunkXY[0] = CENTRE_X - rInner;
      this.gridChunkXY[1] = CENTRE_Y - rInner;
      this.gridChunkXY[2] = CENTRE_X + rInner;
      this.gridChunkXY[3] = CENTRE_Y + rInner;
      chunk++;

      // Chunks 1..32: 2 outer radial bands x 16 angular wedges (never touch CENTRE)
      const bands: readonly [number, number][] = [
        [ringMid1, ringMid2],
        [ringMid2, rings - 1],
      ];
      for (const [rStart, rEnd] of bands) {
        const rMin = ringRadius(rStart);
        const rMax = ringRadius(rEnd);
        for (let sec = 0; sec < SECTORS; sec++) {
          const spokeStart = Math.floor((sec * spokes) / SECTORS);
          const spokeEnd = Math.floor(((sec + 1) * spokes) / SECTORS);
          emitRegion(rStart, rEnd, spokeStart, spokeEnd);

          let minX = Number.POSITIVE_INFINITY;
          let maxX = Number.NEGATIVE_INFINITY;
          let minY = Number.POSITIVE_INFINITY;
          let maxY = Number.NEGATIVE_INFINITY;
          for (let k = 0; k <= 4; k++) {
            const a = ((sec + k * 0.25) / SECTORS) * TWO_PI;
            const ca = Math.cos(a);
            const sa = Math.sin(a);
            const x0 = CENTRE_X + ca * rMin;
            const y0 = CENTRE_Y + sa * rMin;
            const x1 = CENTRE_X + ca * rMax;
            const y1 = CENTRE_Y + sa * rMax;
            if (x0 < minX) minX = x0;
            if (x0 > maxX) maxX = x0;
            if (y0 < minY) minY = y0;
            if (y0 > maxY) maxY = y0;
            if (x1 < minX) minX = x1;
            if (x1 > maxX) maxX = x1;
            if (y1 < minY) minY = y1;
            if (y1 > maxY) maxY = y1;
          }
          const b = chunk * 4;
          this.gridChunkXY[b] = minX - 2;
          this.gridChunkXY[b + 1] = minY - 2;
          this.gridChunkXY[b + 2] = maxX + 2;
          this.gridChunkXY[b + 3] = maxY + 2;
          chunk++;
        }
      }

      this.gridChunkCount = chunk;
      this.gridIndex = this.upload(new Uint16Array(index), true);
      this.gridSpokes = spokes;
      this.gridRings = rings;
    }

    if (!this.treeIndex || treeCount > this.treeIndexCap) {
      if (this.treeIndex) this.gl.deleteBuffer(this.treeIndex);
      const cap = Math.max(treeCount, 600);
      const index = new Uint16Array(cap * 6);
      for (let i = 0; i < cap; i++) {
        const a = i * 4;
        const o = i * 6;
        index[o] = a;
        index[o + 1] = a + 1;
        index[o + 2] = a + 2;
        index[o + 3] = a + 1;
        index[o + 4] = a + 3;
        index[o + 5] = a + 2;
      }
      this.treeIndex = this.upload(index, true);
      this.treeIndexCap = cap;
    }
  }

  /** Frees every landscape but these. */
  keepOnly(ids: string[]) {
    for (const id of this.loaded.keys()) {
      if (!ids.includes(id)) this.free(id);
    }
  }

  private free(id: string) {
    const land = this.loaded.get(id);
    if (!land) return;
    const gl = this.gl;
    if (this.isWebGL2) {
      const gl2 = gl as WebGL2RenderingContext;
      if (land.groundVao) gl2.deleteVertexArray(land.groundVao);
      if (land.thingVao) gl2.deleteVertexArray(land.thingVao);
      if (land.treeVao) gl2.deleteVertexArray(land.treeVao);
    }
    gl.deleteTexture(land.ground);
    gl.deleteTexture(land.trees);
    gl.deleteTexture(land.paint);
    gl.deleteTexture(land.detail);
    gl.deleteTexture(land.panorama);
    gl.deleteBuffer(land.heights);
    gl.deleteBuffer(land.things);
    if (land.forest) gl.deleteBuffer(land.forest);
    this.loaded.delete(id);
  }

  /**
   * Draws opaque & alpha-cutout landscape geometry (things -> ground -> trees).
   * Called AFTER cabin & train so hardware Early-Z skips occluded terrain.
   */
  drawOpaque(id: string, land: Landscape, frame: LandscapeFrame) {
    const data = this.loaded.get(id);
    if (!data) return;
    const gl = this.gl;
    const { view, frustum, show } = frame;
    const eye = view.eye;
    const haze = land.haze;

    gl.disable(gl.BLEND);
    gl.depthMask(true);

    // 1. Trackside things (closest outside geometry -> best Early-Z occluder for ground)
    if (data.thingCount > 0) {
      const th = this.thing;
      gl.useProgram(th.program);
      gl.uniform3f(th.uEye, eye[0], eye[1], eye[2]);
      gl.uniform3f(th.uHaze, haze[0], haze[1], haze[2]);
      gl.uniform3f(th.uBack, 0.02745, 0.02745, 0.03137);
      gl.uniform1f(th.uShow, show);
      gl.uniformMatrix4fv(th.uMvp, false, view.vp);
      gl.uniformMatrix4fv(th.uLightVP, false, frame.lightVP);
      gl.uniform3f(th.uShade, land.shade[0], land.shade[1], land.shade[2]);
      gl.uniform3f(
        th.uGain,
        land.thingGain[0],
        land.thingGain[1],
        land.thingGain[2]
      );
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, data.paint);
      gl.uniform1i(th.uTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, frame.shadow);
      gl.uniform1i(th.uShadowMap, 1);

      if (this.isWebGL2) {
        (gl as WebGL2RenderingContext).bindVertexArray(data.thingVao);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, data.things);
        gl.enableVertexAttribArray(th.aPos);
        gl.vertexAttribPointer(
          th.aPos,
          3,
          gl.UNSIGNED_SHORT,
          true,
          THING_STRIDE,
          0
        );
        gl.enableVertexAttribArray(th.aUv);
        gl.vertexAttribPointer(
          th.aUv,
          2,
          gl.UNSIGNED_SHORT,
          true,
          THING_STRIDE,
          8
        );
      }

      // Frustum-cull angular sectors and merge contiguous visible runs.
      const { offsets, counts, bounds } = data.thingSectors;
      let runStart = -1;
      let runCount = 0;
      for (let s = 0; s < SECTORS; s++) {
        const cnt = counts[s];
        const b = s * 6;
        const vis =
          cnt > 0 &&
          frustumIntersectsAABB(
            frustum,
            bounds[b],
            bounds[b + 1],
            bounds[b + 2],
            bounds[b + 3],
            bounds[b + 4],
            bounds[b + 5]
          );
        if (vis) {
          if (runStart < 0) runStart = offsets[s];
          runCount += cnt;
        } else if (runCount > 0) {
          gl.drawArrays(gl.TRIANGLES, runStart, runCount);
          runStart = -1;
          runCount = 0;
        }
      }
      if (runCount > 0) gl.drawArrays(gl.TRIANGLES, runStart, runCount);

      if (!this.isWebGL2) {
        gl.disableVertexAttribArray(th.aPos);
        gl.disableVertexAttribArray(th.aUv);
      }
    }

    // 2. Ground terrain (frustum-culled angular sectors)
    {
      const g = this.ground;
      gl.useProgram(g.program);
      gl.uniform3f(g.uEye, eye[0], eye[1], eye[2]);
      gl.uniform3f(g.uHaze, haze[0], haze[1], haze[2]);
      gl.uniform3f(g.uBack, 0.02745, 0.02745, 0.03137);
      gl.uniform1f(g.uShow, show);
      gl.uniformMatrix4fv(g.uMvp, false, view.vp);
      gl.uniformMatrix4fv(g.uLightVP, false, frame.lightVP);
      gl.uniform3f(g.uShade, land.shade[0], land.shade[1], land.shade[2]);
      gl.uniform3f(g.uTint, land.tint[0], land.tint[1], land.tint[2]);
      gl.uniform1f(g.uGrassy, land.isGrassy ? 1 : 0);
      gl.uniform2f(g.uHeights, data.low, data.high);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, data.ground);
      gl.uniform1i(g.uTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, frame.shadow);
      gl.uniform1i(g.uShadowMap, 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, data.panorama);
      gl.uniform1i(g.uPanorama, 2);
      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, data.detail);
      gl.uniform1i(g.uDetail, 3);

      if (this.isWebGL2) {
        (gl as WebGL2RenderingContext).bindVertexArray(data.groundVao);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.sharedGrid);
        gl.enableVertexAttribArray(g.aGrid);
        gl.vertexAttribPointer(g.aGrid, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, data.heights);
        gl.enableVertexAttribArray(g.aHeight);
        gl.vertexAttribPointer(g.aHeight, 1, gl.UNSIGNED_SHORT, true, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.gridIndex);
      }

      let runStart = -1;
      let runCount = 0;
      const low = data.low - 1;
      const high = data.high + 1;
      for (let c = 0; c < this.gridChunkCount; c++) {
        const b = c * 4;
        const vis =
          this.gridChunkCounts[c] > 0 &&
          frustumIntersectsAABB(
            frustum,
            this.gridChunkXY[b],
            this.gridChunkXY[b + 1],
            low,
            this.gridChunkXY[b + 2],
            this.gridChunkXY[b + 3],
            high
          );
        if (vis) {
          if (runStart < 0) runStart = this.gridChunkOffsets[c];
          runCount += this.gridChunkCounts[c];
        } else if (runCount > 0) {
          gl.drawElements(
            gl.TRIANGLES,
            runCount,
            gl.UNSIGNED_SHORT,
            runStart * 2
          );
          runStart = -1;
          runCount = 0;
        }
      }
      if (runCount > 0) {
        gl.drawElements(
          gl.TRIANGLES,
          runCount,
          gl.UNSIGNED_SHORT,
          runStart * 2
        );
      }

      if (!this.isWebGL2) {
        gl.disableVertexAttribArray(g.aGrid);
        gl.disableVertexAttribArray(g.aHeight);
      }
    }

    // 3. Trees (skip completely for worlds with 0 trees like Moon & Neon!)
    if (data.treeCount > 0 && data.forest && data.treeSectors) {
      const tr = this.tree;
      if (this.profile.antialias) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.useProgram(tr.program);
      gl.uniform3f(tr.uEye, eye[0], eye[1], eye[2]);
      gl.uniform3f(tr.uHaze, haze[0], haze[1], haze[2]);
      gl.uniform3f(tr.uBack, 0.02745, 0.02745, 0.03137);
      gl.uniform1f(tr.uShow, show);
      gl.uniformMatrix4fv(tr.uMvp, false, view.vp);
      gl.uniform3f(
        tr.uGain,
        land.treeGain[0],
        land.treeGain[1],
        land.treeGain[2]
      );
      gl.uniform1f(tr.uScatter, land.isScattered ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, data.trees);
      gl.uniform1i(tr.uTex, 0);

      if (this.isWebGL2) {
        (gl as WebGL2RenderingContext).bindVertexArray(data.treeVao);
      } else {
        gl.bindBuffer(gl.ARRAY_BUFFER, data.forest);
        gl.enableVertexAttribArray(tr.aBase);
        gl.vertexAttribPointer(
          tr.aBase,
          3,
          gl.FLOAT,
          false,
          TREE_FLOATS * 4,
          0
        );
        gl.enableVertexAttribArray(tr.aSize);
        gl.vertexAttribPointer(
          tr.aSize,
          2,
          gl.FLOAT,
          false,
          TREE_FLOATS * 4,
          12
        );
        gl.enableVertexAttribArray(tr.aCorner);
        gl.vertexAttribPointer(
          tr.aCorner,
          2,
          gl.FLOAT,
          false,
          TREE_FLOATS * 4,
          20
        );
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.treeIndex);
      }

      const { offsets, counts, bounds } = data.treeSectors;
      let runStart = -1;
      let runCount = 0;
      for (let s = 0; s < SECTORS; s++) {
        const cnt = counts[s];
        const b = s * 6;
        const vis =
          cnt > 0 &&
          frustumIntersectsAABB(
            frustum,
            bounds[b],
            bounds[b + 1],
            bounds[b + 2],
            bounds[b + 3],
            bounds[b + 4],
            bounds[b + 5]
          );
        if (vis) {
          if (runStart < 0) runStart = offsets[s];
          runCount += cnt;
        } else if (runCount > 0) {
          gl.drawElements(
            gl.TRIANGLES,
            runCount * 6,
            gl.UNSIGNED_SHORT,
            runStart * 12
          );
          runStart = -1;
          runCount = 0;
        }
      }
      if (runCount > 0) {
        gl.drawElements(
          gl.TRIANGLES,
          runCount * 6,
          gl.UNSIGNED_SHORT,
          runStart * 12
        );
      }

      if (!this.isWebGL2) {
        gl.disableVertexAttribArray(tr.aBase);
        gl.disableVertexAttribArray(tr.aSize);
        gl.disableVertexAttribArray(tr.aCorner);
      }
      if (this.profile.antialias) gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }

    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(null);
    }
  }

  /**
   * Draws the distant sky panorama LAST (with depthMask=false, depthFunc=LEQUAL)
   * so hardware Early-Z skips 75-85% of sky pixels behind the cabin & terrain!
   */
  drawSky(id: string, frame: LandscapeFrame) {
    const data = this.loaded.get(id);
    if (!data) return;
    const gl = this.gl;
    const p = this.panorama;

    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.useProgram(p.program);
    gl.uniformMatrix4fv(p.uMvp, false, frame.view.vp);
    gl.uniform3f(p.uBack, 0.02745, 0.02745, 0.03137);
    gl.uniform1f(p.uShow, frame.show);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, data.panorama);
    gl.uniform1i(p.uPanorama, 2);

    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(this.wallVao);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.wall);
      gl.enableVertexAttribArray(p.aTurn);
      gl.vertexAttribPointer(p.aTurn, 2, gl.FLOAT, false, 0, 0);
    }

    const { offsets, counts, bounds } = this.wallSectors;
    let runStart = -1;
    let runCount = 0;
    for (let s = 0; s < SECTORS; s++) {
      const b = s * 6;
      const vis = frustumIntersectsAABB(
        frame.frustum,
        bounds[b],
        bounds[b + 1],
        bounds[b + 2],
        bounds[b + 3],
        bounds[b + 4],
        bounds[b + 5]
      );
      if (vis) {
        if (runStart < 0) runStart = offsets[s];
        runCount += counts[s];
      } else if (runCount > 0) {
        gl.drawArrays(gl.TRIANGLES, runStart, runCount);
        runStart = -1;
        runCount = 0;
      }
    }
    if (runCount > 0) gl.drawArrays(gl.TRIANGLES, runStart, runCount);

    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(null);
    } else {
      gl.disableVertexAttribArray(p.aTurn);
    }
    gl.depthMask(true);
  }

  destroy() {
    this.destroyed = true;
    const gl = this.gl;
    for (const id of Array.from(this.loaded.keys())) this.free(id);
    if (this.isWebGL2 && this.wallVao) {
      (gl as WebGL2RenderingContext).deleteVertexArray(this.wallVao);
    }
    for (const pass of [this.panorama, this.ground, this.thing, this.tree]) {
      gl.deleteProgram(pass.program);
    }
    for (const buffer of [
      this.wall,
      this.sharedGrid,
      this.gridIndex,
      this.treeIndex,
    ]) {
      gl.deleteBuffer(buffer);
    }
  }
}
