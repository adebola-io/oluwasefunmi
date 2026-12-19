// Zero-allocation column-major 4x4 matrix math and 6-plane frustum culling.

export type Mat4 = Float32Array;
export type Vec3 = [number, number, number];
/** Six inward-pointing frustum planes `(a, b, c, d)` stored flat (24 floats). */
export type FrustumPlanes = Float32Array;

const DEG = Math.PI / 180;

export function createMat4(): Mat4 {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

export function createFrustumPlanes(): FrustumPlanes {
  return new Float32Array(24);
}

export function copyMat4(out: Mat4, src: Mat4): Mat4 {
  out.set(src);
  return out;
}

export function translateMat4(
  out: Mat4,
  m: Mat4,
  x: number,
  y: number,
  z: number
): Mat4 {
  if (out !== m) out.set(m);
  out[12] = m[0] * x + m[4] * y + m[8] * z + m[12];
  out[13] = m[1] * x + m[5] * y + m[9] * z + m[13];
  out[14] = m[2] * x + m[6] * y + m[10] * z + m[14];
  out[15] = m[3] * x + m[7] * y + m[11] * z + m[15];
  return out;
}

/** Matches CSS `rotateZ(deg)`. */
export function rotateZMat4(out: Mat4, m: Mat4, deg: number): Mat4 {
  const rad = deg * DEG;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return rotateZCosSinMat4(out, m, c, s);
}

/** Faster Z-rotation when `cos` and `sin` are already computed. */
export function rotateZCosSinMat4(
  out: Mat4,
  m: Mat4,
  c: number,
  s: number
): Mat4 {
  const m0 = m[0],
    m1 = m[1],
    m2 = m[2],
    m3 = m[3];
  const m4 = m[4],
    m5 = m[5],
    m6 = m[6],
    m7 = m[7];
  if (out !== m) {
    out[8] = m[8];
    out[9] = m[9];
    out[10] = m[10];
    out[11] = m[11];
    out[12] = m[12];
    out[13] = m[13];
    out[14] = m[14];
    out[15] = m[15];
  }
  out[0] = m0 * c + m4 * s;
  out[1] = m1 * c + m5 * s;
  out[2] = m2 * c + m6 * s;
  out[3] = m3 * c + m7 * s;
  out[4] = m4 * c - m0 * s;
  out[5] = m5 * c - m1 * s;
  out[6] = m6 * c - m2 * s;
  out[7] = m7 * c - m3 * s;
  return out;
}

function setPlane(
  out: FrustumPlanes,
  offset: number,
  a: number,
  b: number,
  c: number,
  d: number
) {
  const inv = 1 / (Math.hypot(a, b, c) || 1);
  out[offset] = a * inv;
  out[offset + 1] = b * inv;
  out[offset + 2] = c * inv;
  out[offset + 3] = d * inv;
}

/** Extracts 6 normalized inward-pointing frustum planes from a view-projection matrix. */
export function extractFrustumPlanes(out: FrustumPlanes, vp: Mat4) {
  const m0 = vp[0],
    m1 = vp[1],
    m2 = vp[2],
    m3 = vp[3];
  const m4 = vp[4],
    m5 = vp[5],
    m6 = vp[6],
    m7 = vp[7];
  const m8 = vp[8],
    m9 = vp[9],
    m10 = vp[10],
    m11 = vp[11];
  const m12 = vp[12],
    m13 = vp[13],
    m14 = vp[14],
    m15 = vp[15];
  // Left, Right, Bottom, Top, Near, Far
  setPlane(out, 0, m3 + m0, m7 + m4, m11 + m8, m15 + m12);
  setPlane(out, 4, m3 - m0, m7 - m4, m11 - m8, m15 - m12);
  setPlane(out, 8, m3 + m1, m7 + m5, m11 + m9, m15 + m13);
  setPlane(out, 12, m3 - m1, m7 - m5, m11 - m9, m15 - m13);
  setPlane(out, 16, m3 + m2, m7 + m6, m11 + m10, m15 + m14);
  setPlane(out, 20, m3 - m2, m7 - m6, m11 - m10, m15 - m14);
}

/** Zero-allocation sphere-vs-frustum test. */
export function frustumIntersectsSphere(
  planes: FrustumPlanes,
  cx: number,
  cy: number,
  cz: number,
  radius: number
): boolean {
  for (let i = 0; i < 24; i += 4) {
    if (
      planes[i] * cx + planes[i + 1] * cy + planes[i + 2] * cz + planes[i + 3] <
      -radius
    ) {
      return false;
    }
  }
  return true;
}

/** Zero-allocation axis-aligned bounding box vs frustum test. */
export function frustumIntersectsAABB(
  planes: FrustumPlanes,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): boolean {
  for (let i = 0; i < 24; i += 4) {
    const a = planes[i];
    const b = planes[i + 1];
    const c = planes[i + 2];
    const px = a >= 0 ? maxX : minX;
    const py = b >= 0 ? maxY : minY;
    const pz = c >= 0 ? maxZ : minZ;
    if (a * px + b * py + c * pz + planes[i + 3] < 0) return false;
  }
  return true;
}

/** Zero-allocation projection of a 3D point to viewport CSS pixels (writes into `out`). */
export function projectToScreenInto(
  mvp: Mat4,
  x: number,
  y: number,
  z: number,
  viewW: number,
  viewH: number,
  out: Float32Array,
  offset: number
): boolean {
  const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  const cz = mvp[2] * x + mvp[6] * y + mvp[10] * z + mvp[14];
  const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
  if (cw <= 0.0001) return false;
  const invW = 1 / cw;
  out[offset] = (cx * invW * 0.5 + 0.5) * viewW;
  out[offset + 1] = (0.5 - cy * invW * 0.5) * viewH;
  out[offset + 2] = cz * invW;
  return true;
}

/** Zero-allocation point-in-convex-quad test over flat `[x0,y0,z0, x1,y1,z1, ...]` buffer. */
export function pointInProjectedQuad(
  px: number,
  py: number,
  q: Float32Array
): boolean {
  let pos = 0;
  let neg = 0;
  for (let i = 0; i < 4; i++) {
    const a = i * 3;
    const b = ((i + 1) & 3) * 3;
    const ax = q[a];
    const ay = q[a + 1];
    const cross = (q[b] - ax) * (py - ay) - (q[b + 1] - ay) * (px - ax);
    if (cross > 0) pos++;
    else if (cross < 0) neg++;
  }
  return pos === 0 || neg === 0;
}
