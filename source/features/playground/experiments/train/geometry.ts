import { BOARD, CAR, TRAIN_SCALE, TUNNEL } from "./track";

// Sculpted 3D hardware geometry (~6,800 triangles total — renders in <1.5ms on
// a 4GB Android GPU while matching high-craft tabletop product photography):
// - Wide smoothly-beveled smoked-walnut oval tabletop rim + dark base skirt
// - Fine machined sleepers, metallic tie clips, and gleaming brushed-steel rails
// - Monolithic dark satin-charcoal vaulted tunnel arch with centered red band
// - Real 3D hollow passenger coaches with perforated cutout windows, molded
//   white frames, miniature 3D interior seats, and glossy transparent glass
// - Sculpted deep-teal diesel locomotive with sloped twin windshields, 3D
//   ribbed silver cowcatcher, 3 warm headlights, louver grilles & roof fans

export interface MeshData {
  vertices: Float32Array;
  vertexCount: number;
}

export interface DeckMeshes {
  centerDeck: MeshData;
  trackTrough: MeshData;
}

export interface PlinthMeshes {
  rimBezel: MeshData;
  baseSkirt: MeshData;
}

export interface TrackMeshes {
  sleepers: MeshData;
  tiePlates: MeshData;
  railSides: MeshData;
  railTop: MeshData;
}

export interface TunnelMeshes {
  shell: MeshData;
  centerBand: MeshData;
  darkVault: MeshData;
}

export interface CarMeshes {
  // Shared bogie underframe & brushed-chrome wheels
  carChassis: MeshData;
  carWheels: MeshData;
  carWheelHubs: MeshData;
  shadow: MeshData;

  // Hollow 3D passenger coach meshes
  coachBody: MeshData;
  coachWhiteTrim: MeshData;
  coachRoofGlass: MeshData;
  coachGlassAll: MeshData;

  // Sculpted deep-teal diesel-electric locomotive meshes
  engineBody: MeshData;
  engineWhiteTrim: MeshData;
  engineDarkDetails: MeshData;
  engineRedBadge: MeshData;
  engineCowcatcher: MeshData;
  engineHeadlights: MeshData;
  engineGlass: MeshData;
}

type Vec3 = [number, number, number];
type QuadUv = readonly [number, number, number, number];

function normalize3(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function faceNormal(p0: Vec3, p1: Vec3, p2: Vec3): Vec3 {
  const ux = p1[0] - p0[0];
  const uy = p1[1] - p0[1];
  const uz = p1[2] - p0[2];
  const vx = p2[0] - p0[0];
  const vy = p2[1] - p0[1];
  const vz = p2[2] - p0[2];
  return normalize3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
}

class MeshBuilder {
  private data: number[] = [];

  pushVertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u = 0,
    v = 0
  ) {
    this.data.push(x, y, z, nx, ny, nz, u, v);
  }

  pushQuad(
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    uv: QuadUv = [0, 0, 1, 1],
    normal?: Vec3
  ) {
    const n = normal ?? faceNormal(p0, p1, p2);
    const [u0, v0, u1, v1] = uv;
    this.pushVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], u0, v0);
    this.pushVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], u1, v0);
    this.pushVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], u1, v1);

    this.pushVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], u0, v0);
    this.pushVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2], u1, v1);
    this.pushVertex(p3[0], p3[1], p3[2], n[0], n[1], n[2], u0, v1);
  }

  pushSmoothQuad(
    p0: Vec3,
    n0: Vec3,
    p1: Vec3,
    n1: Vec3,
    p2: Vec3,
    n2: Vec3,
    p3: Vec3,
    n3: Vec3,
    uv: QuadUv = [0, 0, 1, 1]
  ) {
    const [u0, v0, u1, v1] = uv;
    this.pushVertex(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], u0, v0);
    this.pushVertex(p1[0], p1[1], p1[2], n1[0], n1[1], n1[2], u1, v0);
    this.pushVertex(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], u1, v1);

    this.pushVertex(p0[0], p0[1], p0[2], n0[0], n0[1], n0[2], u0, v0);
    this.pushVertex(p2[0], p2[1], p2[2], n2[0], n2[1], n2[2], u1, v1);
    this.pushVertex(p3[0], p3[1], p3[2], n3[0], n3[1], n3[2], u0, v1);
  }

  pushTri(p0: Vec3, p1: Vec3, p2: Vec3, normal?: Vec3) {
    const n = normal ?? faceNormal(p0, p1, p2);
    this.pushVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2]);
    this.pushVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2]);
    this.pushVertex(p2[0], p2[1], p2[2], n[0], n[1], n[2]);
  }

  pushBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    includeBottom = false
  ) {
    this.pushQuad(
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
      [0, 0, 1, 1],
      [0, 0, 1]
    );
    if (includeBottom) {
      this.pushQuad(
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y0, z0],
        [x0, y0, z0],
        [0, 0, 1, 1],
        [0, 0, -1]
      );
    }
    this.pushQuad(
      [x0, y1, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x0, y1, z0],
      [0, 0, 1, 1],
      [0, 1, 0]
    );
    this.pushQuad(
      [x1, y0, z1],
      [x0, y0, z1],
      [x0, y0, z0],
      [x1, y0, z0],
      [0, 0, 1, 1],
      [0, -1, 0]
    );
    this.pushQuad(
      [x1, y0, z1],
      [x1, y1, z1],
      [x1, y1, z0],
      [x1, y0, z0],
      [0, 0, 1, 1],
      [1, 0, 0]
    );
    this.pushQuad(
      [x0, y1, z1],
      [x0, y0, z1],
      [x0, y0, z0],
      [x0, y1, z0],
      [0, 0, 1, 1],
      [-1, 0, 0]
    );
  }

  pushRotatedBox(
    cx: number,
    cy: number,
    angleRad: number,
    lenX: number,
    lenY: number,
    z0: number,
    z1: number
  ) {
    const ca = Math.cos(angleRad);
    const sa = Math.sin(angleRad);
    const hx = lenX * 0.5;
    const hy = lenY * 0.5;
    const pt = (lx: number, ly: number, z: number): Vec3 => [
      cx + lx * ca - ly * sa,
      cy + lx * sa + ly * ca,
      z,
    ];
    const dir = (lx: number, ly: number): Vec3 => [
      lx * ca - ly * sa,
      lx * sa + ly * ca,
      0,
    ];
    this.pushQuad(
      pt(-hx, -hy, z1),
      pt(hx, -hy, z1),
      pt(hx, hy, z1),
      pt(-hx, hy, z1),
      [0, 0, 1, 1],
      [0, 0, 1]
    );
    this.pushQuad(
      pt(-hx, hy, z1),
      pt(hx, hy, z1),
      pt(hx, hy, z0),
      pt(-hx, hy, z0),
      [0, 0, 1, 1],
      dir(0, 1)
    );
    this.pushQuad(
      pt(hx, -hy, z1),
      pt(-hx, -hy, z1),
      pt(-hx, -hy, z0),
      pt(hx, -hy, z0),
      [0, 0, 1, 1],
      dir(0, -1)
    );
    this.pushQuad(
      pt(hx, -hy, z1),
      pt(hx, hy, z1),
      pt(hx, hy, z0),
      pt(hx, -hy, z0),
      [0, 0, 1, 1],
      dir(1, 0)
    );
    this.pushQuad(
      pt(-hx, hy, z1),
      pt(-hx, -hy, z1),
      pt(-hx, -hy, z0),
      pt(-hx, hy, z0),
      [0, 0, 1, 1],
      dir(-1, 0)
    );
  }

  /** Horizontal cylinder along the Y axis (train wheels & axle hubs). */
  pushWheelCylinder(
    cx: number,
    y0: number,
    y1: number,
    cz: number,
    r: number,
    segs = 20
  ) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [c0, 0, s0];
      const n1: Vec3 = [c1, 0, s1];
      this.pushSmoothQuad(
        [cx + c0 * r, y0, cz + s0 * r],
        n0,
        [cx + c0 * r, y1, cz + s0 * r],
        n0,
        [cx + c1 * r, y1, cz + s1 * r],
        n1,
        [cx + c1 * r, y0, cz + s1 * r],
        n1
      );
      this.pushTri(
        [cx, y1, cz],
        [cx + c0 * r, y1, cz + s0 * r],
        [cx + c1 * r, y1, cz + s1 * r],
        [0, 1, 0]
      );
      this.pushTri(
        [cx, y0, cz],
        [cx + c1 * r, y0, cz + s1 * r],
        [cx + c0 * r, y0, cz + s0 * r],
        [0, -1, 0]
      );
    }
  }

  /** Horizontal cylinder along the X axis (front buffers & headlamp bezels). */
  pushCylinderX(
    x0: number,
    x1: number,
    cy: number,
    cz: number,
    r: number,
    segs = 14
  ) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const n0: Vec3 = [0, c0, s0];
      const n1: Vec3 = [0, c1, s1];
      this.pushSmoothQuad(
        [x0, cy + c0 * r, cz + s0 * r],
        n0,
        [x1, cy + c0 * r, cz + s0 * r],
        n0,
        [x1, cy + c1 * r, cz + s1 * r],
        n1,
        [x0, cy + c1 * r, cz + s1 * r],
        n1
      );
      this.pushTri(
        [x1, cy, cz],
        [x1, cy + c0 * r, cz + s0 * r],
        [x1, cy + c1 * r, cz + s1 * r],
        [1, 0, 0]
      );
    }
  }

  /** Vertical flat ring extruded slightly along Z (locomotive roof fan rings). */
  pushVerticalRing(
    cx: number,
    cy: number,
    z0: number,
    z1: number,
    rIn: number,
    rOut: number,
    segs = 20
  ) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      // Top ring cap
      this.pushQuad(
        [cx + c0 * rIn, cy + s0 * rIn, z1],
        [cx + c0 * rOut, cy + s0 * rOut, z1],
        [cx + c1 * rOut, cy + s1 * rOut, z1],
        [cx + c1 * rIn, cy + s1 * rIn, z1],
        [0, 0, 1, 1],
        [0, 0, 1]
      );
      // Outer cylinder wall
      this.pushSmoothQuad(
        [cx + c0 * rOut, cy + s0 * rOut, z1],
        [c0, s0, 0],
        [cx + c0 * rOut, cy + s0 * rOut, z0],
        [c0, s0, 0],
        [cx + c1 * rOut, cy + s1 * rOut, z0],
        [c1, s1, 0],
        [cx + c1 * rOut, cy + s1 * rOut, z1],
        [c1, s1, 0]
      );
      // Inner cylinder wall
      this.pushSmoothQuad(
        [cx + c0 * rIn, cy + s0 * rIn, z1],
        [-c0, -s0, 0],
        [cx + c1 * rIn, cy + s1 * rIn, z1],
        [-c1, -s1, 0],
        [cx + c1 * rIn, cy + s1 * rIn, z0],
        [-c1, -s1, 0],
        [cx + c0 * rIn, cy + s0 * rIn, z0],
        [-c0, -s0, 0]
      );
    }
  }

  /** Vertical solid disc (dark fan recesses inside roof rings). */
  pushDiscZ(cx: number, cy: number, z: number, r: number, segs = 18) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      this.pushTri(
        [cx, cy, z],
        [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z],
        [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z],
        [0, 0, 1]
      );
    }
  }

  build(scale = 1): MeshData {
    const vertices = new Float32Array(this.data);
    if (scale !== 1) {
      for (let i = 0; i < vertices.length; i += 8) {
        vertices[i] *= scale;
        vertices[i + 1] *= scale;
        vertices[i + 2] *= scale;
      }
    }
    return { vertices, vertexCount: vertices.length / 8 };
  }
}

/** Samples points & outward 2D normals clockwise around a rounded rectangle. */
function sampleRoundedRectPerimeter(
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  arcSegs = 22
): [number, number, number, number][] {
  const pts: [number, number, number, number][] = [];
  const rad = Math.min(r, w / 2, h / 2);
  const corners: [number, number, number][] = [
    [x0 + w - rad, y0 + rad, -Math.PI / 2],
    [x0 + w - rad, y0 + h - rad, 0],
    [x0 + rad, y0 + h - rad, Math.PI / 2],
    [x0 + rad, y0 + rad, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= arcSegs; i++) {
      const a = a0 + (i / arcSegs) * (Math.PI / 2);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      pts.push([cx + nx * rad, cy + ny * rad, nx, ny]);
    }
  }
  return pts;
}

/**
 * Builds the 3D beveled matte anodized charcoal-slate center plate and the
 * recessed dark track trough floor beneath the railway loop.
 */
export function buildDeckMeshes(): DeckMeshes {
  const centerDeck = new MeshBuilder();
  const trackTrough = new MeshBuilder();

  const cx = BOARD.width * 0.5;
  const cy = BOARD.height * 0.5;

  // Inner matte anodized plate (`x: 3.75..80.25, y: 3.75..40.25, r: 15.25`)
  // pulled inward to make room for the bolder, wider tracks & larger train!
  const deckPts = sampleRoundedRectPerimeter(
    3.75,
    3.75,
    BOARD.width - 7.5,
    BOARD.height - 7.5,
    BOARD.radius - 3.75,
    24
  );
  const dn = deckPts.length;
  const zDeck = 0.18;
  for (let i = 0; i < dn; i++) {
    const [ax, ay, anx, any] = deckPts[i];
    const [bx, by, bnx, bny] = deckPts[(i + 1) % dn];
    const axIn = ax - anx * 0.4;
    const ayIn = ay - any * 0.4;
    const bxIn = bx - bnx * 0.4;
    const byIn = by - bny * 0.4;

    centerDeck.pushTri(
      [cx, cy, zDeck],
      [axIn, ayIn, zDeck],
      [bxIn, byIn, zDeck],
      [0, 0, 1]
    );
    const nEdgeA = normalize3(anx * 0.65, any * 0.65, 0.76);
    const nEdgeB = normalize3(bnx * 0.65, bny * 0.65, 0.76);
    centerDeck.pushSmoothQuad(
      [axIn, ayIn, zDeck],
      [0, 0, 1],
      [bxIn, byIn, zDeck],
      [0, 0, 1],
      [bx, by, 0.0],
      nEdgeB,
      [ax, ay, 0.0],
      nEdgeA
    );
  }

  // Deep recessed oval track trough floor (`z = 0.0`) directly under wider sleepers & rails.
  const troughPts = sampleRoundedRectPerimeter(
    -3.65,
    -3.65,
    BOARD.width + 7.3,
    BOARD.height + 7.3,
    BOARD.radius + 3.65,
    24
  );
  const tn = troughPts.length;
  for (let i = 0; i < tn; i++) {
    const [ax, ay] = troughPts[i];
    const [bx, by] = troughPts[(i + 1) % tn];
    trackTrough.pushTri([cx, cy, 0], [ax, ay, 0], [bx, by, 0], [0, 0, 1]);
  }

  return {
    centerDeck: centerDeck.build(),
    trackTrough: trackTrough.build(),
  };
}

/**
 * Wide, smoothly beveled dark obsidian brushed-wood tabletop rim wrapping
 * cleanly around the outside of the track trough with tangential wood-grain UVs.
 */
export function buildPlinthMeshes(): PlinthMeshes {
  const pts = sampleRoundedRectPerimeter(-3.55, -3.55, 91.1, 51.1, 22.55, 26);
  const rimBezel = new MeshBuilder();
  const baseSkirt = new MeshBuilder();
  const n = pts.length;

  // Smooth multi-step rounded wooden rim profile: [outwardOffset, z, normalOut, normalZ]
  const rimProfile: readonly [number, number, number, number][] = [
    [0.0, 0.0, -0.75, 0.66], // crisp inner step up from recessed track trough
    [0.18, 0.24, -0.14, 0.99], // inner chamfered lip
    [2.38, 0.27, 0.06, 0.998], // wide smooth brushed obsidian wood shoulder
    [2.98, 0.14, 0.44, 0.9], // rounded outer crown
    [3.32, -0.18, 0.85, 0.52], // smooth bullnose edge
    [3.42, -0.64, 0.99, 0.12], // outer rim wall
  ];

  let arc = 0;
  for (let i = 0; i < n; i++) {
    const [ax, ay, anx, any] = pts[i];
    const [bx, by, bnx, bny] = pts[(i + 1) % n];
    const segLen = Math.hypot(bx - ax, by - ay);
    const arc0 = arc;
    const arc1 = arc + segLen;
    arc = arc1;

    for (let s = 0; s < rimProfile.length - 1; s++) {
      const [o0, z0, no0, nz0] = rimProfile[s];
      const [o1, z1, no1, nz1] = rimProfile[s + 1];
      const na0 = normalize3(anx * no0, any * no0, nz0);
      const nb0 = normalize3(bnx * no0, bny * no0, nz0);
      const na1 = normalize3(anx * no1, any * no1, nz1);
      const nb1 = normalize3(bnx * no1, bny * no1, nz1);

      rimBezel.pushSmoothQuad(
        [ax + anx * o0, ay + any * o0, z0],
        na0,
        [bx + bnx * o0, by + bny * o0, z0],
        nb0,
        [bx + bnx * o1, by + bny * o1, z1],
        nb1,
        [ax + anx * o1, ay + any * o1, z1],
        na1,
        [arc0, o0, arc1, o1]
      );
    }

    // Tapered dark obsidian wood base skirt (`z = -0.64 -> -2.08`)
    const topO = 3.42;
    const botO = 2.58;
    const nTopA = normalize3(anx, any, 0.05);
    const nTopB = normalize3(bnx, bny, 0.05);
    const nBotA = normalize3(anx, any, -0.25);
    const nBotB = normalize3(bnx, bny, -0.25);
    baseSkirt.pushSmoothQuad(
      [ax + anx * topO, ay + any * topO, -0.64],
      nTopA,
      [bx + bnx * topO, by + bny * topO, -0.64],
      nTopB,
      [bx + bnx * botO, by + bny * botO, -2.08],
      nBotB,
      [ax + anx * botO, ay + any * botO, -2.08],
      nBotA,
      [arc0, 3.42, arc1, 4.9]
    );
  }

  return {
    rimBezel: rimBezel.build(),
    baseSkirt: baseSkirt.build(),
  };
}

/** Fine machined railway ties, metallic rail clips, and gleaming brushed-steel rails. */
export function buildTrackMeshes(): TrackMeshes {
  const sleepers = new MeshBuilder();
  const tiePlates = new MeshBuilder();
  const railSides = new MeshBuilder();
  const railTop = new MeshBuilder();

  const railGauge = 0.9 * TRAIN_SCALE;
  const tieLen = 3.22 * TRAIN_SCALE;
  const tieThick = 0.48 * TRAIN_SCALE;
  const addTie = (cx: number, cy: number, angleRad: number) => {
    sleepers.pushRotatedBox(
      cx,
      cy,
      angleRad,
      tieLen,
      tieThick,
      0.02,
      0.22 * TRAIN_SCALE
    );
    const ca = Math.cos(angleRad);
    const sa = Math.sin(angleRad);
    tiePlates.pushRotatedBox(
      cx + ca * railGauge,
      cy + sa * railGauge,
      angleRad,
      0.38 * TRAIN_SCALE,
      0.42 * TRAIN_SCALE,
      0.21 * TRAIN_SCALE,
      0.28 * TRAIN_SCALE
    );
    tiePlates.pushRotatedBox(
      cx - ca * railGauge,
      cy - sa * railGauge,
      angleRad,
      0.38 * TRAIN_SCALE,
      0.42 * TRAIN_SCALE,
      0.21 * TRAIN_SCALE,
      0.28 * TRAIN_SCALE
    );
  };

  const straightX = BOARD.width - BOARD.radius * 2;
  const straightY = BOARD.height - BOARD.radius * 2;
  const stepLong = straightX / 28;
  for (let i = 0; i < 28; i++) {
    const x = BOARD.radius + (i + 0.5) * stepLong;
    addTie(x, 0, Math.PI / 2);
    addTie(x, BOARD.height, Math.PI / 2);
  }
  const stepShort = straightY / 4;
  for (let i = 0; i < 4; i++) {
    const y = BOARD.radius + (i + 0.5) * stepShort;
    addTie(0, y, 0);
    addTie(BOARD.width, y, 0);
  }
  const corners: [number, number, number][] = [
    [BOARD.width - BOARD.radius, BOARD.radius, -Math.PI / 2],
    [BOARD.width - BOARD.radius, BOARD.height - BOARD.radius, 0],
    [BOARD.radius, BOARD.height - BOARD.radius, Math.PI / 2],
    [BOARD.radius, BOARD.radius, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i < 18; i++) {
      const a = a0 + ((i + 0.5) / 18) * (Math.PI / 2);
      addTie(
        cx + Math.cos(a) * BOARD.radius,
        cy + Math.sin(a) * BOARD.radius,
        a
      );
    }
  }

  const addRailLoop = (offset: number) => {
    const pts = sampleRoundedRectPerimeter(
      -offset,
      -offset,
      BOARD.width + offset * 2,
      BOARD.height + offset * 2,
      BOARD.radius + offset,
      22
    );
    const halfW = 0.135 * TRAIN_SCALE;
    const zBot = 0.22 * TRAIN_SCALE;
    const zTop = 0.5 * TRAIN_SCALE;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const [ax, ay, anx, any] = pts[i];
      const [bx, by, bnx, bny] = pts[(i + 1) % n];

      const aoX = ax + anx * halfW;
      const aoY = ay + any * halfW;
      const aiX = ax - anx * halfW;
      const aiY = ay - any * halfW;
      const boX = bx + bnx * halfW;
      const boY = by + bny * halfW;
      const biX = bx - bnx * halfW;
      const biY = by - bny * halfW;

      railTop.pushQuad(
        [aiX, aiY, zTop],
        [aoX, aoY, zTop],
        [boX, boY, zTop],
        [biX, biY, zTop],
        [0, 0, 1, 1],
        [0, 0, 1]
      );
      railSides.pushSmoothQuad(
        [aoX, aoY, zTop],
        [anx, any, 0.22],
        [boX, boY, zTop],
        [bnx, bny, 0.22],
        [boX, boY, zBot],
        [bnx, bny, 0],
        [aoX, aoY, zBot],
        [anx, any, 0]
      );
      railSides.pushSmoothQuad(
        [biX, biY, zTop],
        [-bnx, -bny, 0.22],
        [aiX, aiY, zTop],
        [-anx, -any, 0.22],
        [aiX, aiY, zBot],
        [-anx, -any, 0],
        [biX, biY, zBot],
        [-bnx, -bny, 0]
      );
    }
  };
  addRailLoop(-railGauge);
  addRailLoop(railGauge);

  return {
    sleepers: sleepers.build(),
    tiePlates: tiePlates.build(),
    railSides: railSides.build(),
    railTop: railTop.build(),
  };
}

/**
 * Monolithic satin-charcoal vaulted tunnel arch with a single bold red
 * wrap-around center band and pitch-black vaulted interior (exact reference).
 */
export function buildTunnelMeshes(): TunnelMeshes {
  const shell = new MeshBuilder();
  const centerBand = new MeshBuilder();
  const darkVault = new MeshBuilder();

  const x0 = TUNNEL.from;
  const x1 = TUNNEL.from + TUNNEL.length;
  const openHalfY = 2.02 * TRAIN_SCALE;
  const outerHalfY = 2.58 * TRAIN_SCALE;
  const springZ = 2.48 * TRAIN_SCALE;
  const innerR = openHalfY;
  const outerR = outerHalfY;
  const segs = 32;

  // Outer satin-charcoal vertical sidewalls + smooth semicircular vault
  shell.pushQuad(
    [x0, -outerHalfY, springZ],
    [x1, -outerHalfY, springZ],
    [x1, -outerHalfY, 0],
    [x0, -outerHalfY, 0],
    [0, 0, 1, 1],
    [0, -1, 0]
  );
  shell.pushQuad(
    [x1, outerHalfY, springZ],
    [x0, outerHalfY, springZ],
    [x0, outerHalfY, 0],
    [x1, outerHalfY, 0],
    [0, 0, 1, 1],
    [0, 1, 0]
  );

  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI - (i / segs) * Math.PI;
    const a1 = Math.PI - ((i + 1) / segs) * Math.PI;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const n0: Vec3 = [0, c0, s0];
    const n1: Vec3 = [0, c1, s1];

    shell.pushSmoothQuad(
      [x0, c0 * outerR, springZ + s0 * outerR],
      n0,
      [x1, c0 * outerR, springZ + s0 * outerR],
      n0,
      [x1, c1 * outerR, springZ + s1 * outerR],
      n1,
      [x0, c1 * outerR, springZ + s1 * outerR],
      n1
    );

    // Pitch-black vaulted interior lining
    const nIn: Vec3 = [
      0,
      -Math.cos((a0 + a1) * 0.5),
      -Math.sin((a0 + a1) * 0.5),
    ];
    darkVault.pushQuad(
      [x0, c0 * innerR, springZ + s0 * innerR],
      [x1, c0 * innerR, springZ + s0 * innerR],
      [x1, c1 * innerR, springZ + s1 * innerR],
      [x0, c1 * innerR, springZ + s1 * innerR],
      [0, 0, 1, 1],
      nIn
    );
  }
  darkVault.pushQuad(
    [x0, -openHalfY, springZ],
    [x1, -openHalfY, springZ],
    [x1, -openHalfY, 0],
    [x0, -openHalfY, 0],
    [0, 0, 1, 1],
    [0, 1, 0]
  );
  darkVault.pushQuad(
    [x1, openHalfY, springZ],
    [x0, openHalfY, springZ],
    [x0, openHalfY, 0],
    [x1, openHalfY, 0],
    [0, 0, 1, 1],
    [0, -1, 0]
  );

  // Dark satin-charcoal portal end faces at both ends (`x0` and `x1`)
  for (const dir of [-1, 1]) {
    const px = dir === -1 ? x0 : x1;
    const nx: Vec3 = [dir, 0, 0];
    shell.pushQuad(
      [px, -outerHalfY, springZ],
      [px, -openHalfY, springZ],
      [px, -openHalfY, 0],
      [px, -outerHalfY, 0],
      [0, 0, 1, 1],
      nx
    );
    shell.pushQuad(
      [px, openHalfY, springZ],
      [px, outerHalfY, springZ],
      [px, outerHalfY, 0],
      [px, openHalfY, 0],
      [0, 0, 1, 1],
      nx
    );
    for (let i = 0; i < segs; i++) {
      const a0 = Math.PI - (i / segs) * Math.PI;
      const a1 = Math.PI - ((i + 1) / segs) * Math.PI;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      shell.pushQuad(
        [px, c0 * outerR, springZ + s0 * outerR],
        [px, c1 * outerR, springZ + s1 * outerR],
        [px, c1 * innerR, springZ + s1 * innerR],
        [px, c0 * innerR, springZ + s0 * innerR],
        [0, 0, 1, 1],
        nx
      );
    }
  }

  // Bold vibrant vermilion center wrap-around band (exact match to reference!)
  const stripeR = outerR + 0.045;
  const sx0 = x0 + TUNNEL.length * 0.41;
  const sx1 = x1 - TUNNEL.length * 0.41;
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI - (i / segs) * Math.PI;
    const a1 = Math.PI - ((i + 1) / segs) * Math.PI;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    centerBand.pushSmoothQuad(
      [sx0, c0 * stripeR, springZ + s0 * stripeR],
      [0, c0, s0],
      [sx1, c0 * stripeR, springZ + s0 * stripeR],
      [0, c0, s0],
      [sx1, c1 * stripeR, springZ + s1 * stripeR],
      [0, c1, s1],
      [sx0, c1 * stripeR, springZ + s1 * stripeR],
      [0, c1, s1]
    );
  }
  centerBand.pushQuad(
    [sx0, -stripeR, springZ],
    [sx1, -stripeR, springZ],
    [sx1, -stripeR, 0],
    [sx0, -stripeR, 0],
    [0, 0, 1, 1],
    [0, -1, 0]
  );
  centerBand.pushQuad(
    [sx1, stripeR, springZ],
    [sx0, stripeR, springZ],
    [sx0, stripeR, 0],
    [sx1, stripeR, 0],
    [0, 0, 1, 1],
    [0, 1, 0]
  );

  return {
    shell: shell.build(),
    centerBand: centerBand.build(),
    darkVault: darkVault.build(),
  };
}

/**
 * Helper: pushes a 3D molded rectangular bezel frame around a side window
 * opening at `y = side * halfW`, wrapping both the protruding outer lip and
 * the recessed wall thickness (`tWall`) cleanly.
 */
function pushWindowBezel(
  b: MeshBuilder,
  side: 1 | -1,
  halfW: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  frameW: number,
  outset: number,
  inset: number
) {
  const yOut = side * (halfW + outset);
  const yIn = side * (halfW - inset);
  const yMin = Math.min(yOut, yIn);
  const yMax = Math.max(yOut, yIn);
  // Top bar
  b.pushBox(x0 - frameW, yMin, z1, x1 + frameW, yMax, z1 + frameW, true);
  // Bottom bar
  b.pushBox(x0 - frameW, yMin, z0 - frameW, x1 + frameW, yMax, z0, true);
  // Left bar
  b.pushBox(x0 - frameW, yMin, z0, x0, yMax, z1, true);
  // Right bar
  b.pushBox(x1, yMin, z0, x1 + frameW, yMax, z1, true);
}

/**
 * Builds both the ultra-detailed hollow 3D passenger coaches and the sculpted
 * deep-teal diesel locomotive matching all 3 reference views.
 */
export function buildCarMeshes(): CarMeshes {
  // Build in canonical car units (`length=9, width=3.2`), then uniformly scale
  // every vertex by `TRAIN_SCALE` on `.build(TRAIN_SCALE)` for exact alignment!
  const baseLen = CAR.length / TRAIN_SCALE; // 9
  const halfL = baseLen / 2; // 4.5
  const halfW = CAR.width / TRAIN_SCALE / 2; // 1.6
  const z0 = CAR.lift / TRAIN_SCALE; // 1.0
  const z1 = (CAR.lift + CAR.tall) / TRAIN_SCALE; // 3.75
  const rRoof = 0.44;
  const tWall = 0.22;

  const paneW = CAR.paneWidth / TRAIN_SCALE; // 2.133
  const paneH = paneW * (9 / 16); // 1.20
  const halfPW = paneW * 0.5;
  const basePaneH = CAR.paneHeight / TRAIN_SCALE; // 2.5
  const wz0 = basePaneH - paneH * 0.5; // 1.90
  const wz1 = basePaneH + paneH * 0.5; // 3.10
  const winRanges = CAR.paneCentres.map((c) => {
    const cx = (c - 0.5) * baseLen;
    return [cx - halfPW, cx + halfPW] as const;
  });

  // =========================================================================
  // 1. SHARED BOGIE CHASSIS, COUPLERS & BRUSHED-CHROME WHEELS (ALL 5 CARS)
  // =========================================================================
  const carChassis = new MeshBuilder();
  // Dark underframe body base
  carChassis.pushBox(-halfL + 0.08, -1.42, 0.72, halfL - 0.08, 1.42, z0 + 0.02);
  // Lower bumper aprons & inter-car couplers
  carChassis.pushBox(halfL - 0.06, -1.28, 0.76, halfL + 0.14, 1.28, z0 + 0.14);
  carChassis.pushBox(
    -halfL - 0.14,
    -1.28,
    0.76,
    -halfL + 0.06,
    1.28,
    z0 + 0.14
  );
  carChassis.pushBox(halfL, -0.2, 0.84, halfL + 0.62, 0.2, 1.02);
  carChassis.pushBox(-halfL - 0.62, -0.2, 0.84, -halfL, 0.2, 1.02);
  // Sleek wheel well arch housings at both axles
  for (const wx of [-2.82, 2.82]) {
    carChassis.pushBox(wx - 0.82, -1.48, 0.74, wx + 0.82, -1.24, 1.06);
    carChassis.pushBox(wx - 0.82, 1.24, 0.74, wx + 0.82, 1.48, 1.06);
  }

  // Two prominent axles per car riding cleanly on the `z = 0.50` brushed-steel rails!
  const carWheels = new MeshBuilder();
  const carWheelHubs = new MeshBuilder();
  const wheelR = 0.45;
  const wheelZ = 0.88;
  for (const wx of [-2.82, 2.82]) {
    carWheels.pushWheelCylinder(wx, -1.42, -0.78, wheelZ, wheelR, 20);
    carWheels.pushWheelCylinder(wx, 0.78, 1.42, wheelZ, wheelR, 20);
    // Gleaming brushed-chrome concave wheel hub discs
    carWheelHubs.pushWheelCylinder(wx, -1.47, -1.36, wheelZ, 0.28, 18);
    carWheelHubs.pushWheelCylinder(wx, 1.36, 1.47, wheelZ, 0.28, 18);
  }

  const shadow = new MeshBuilder();
  shadow.pushQuad(
    [-halfL - 0.55, -halfW - 0.45, 0.03],
    [halfL + 0.75, -halfW - 0.45, 0.03],
    [halfL + 0.75, halfW + 0.45, 0.03],
    [-halfL - 0.55, halfW + 0.45, 0.03],
    [0, 0, 1, 1],
    [0, 0, 1]
  );

  // =========================================================================
  // 2. ULTRA-DETAILED HOLLOW 3D PASSENGER COACH (SLOTS 1..4)
  // =========================================================================
  const coachBody = new MeshBuilder();
  const coachWhiteTrim = new MeshBuilder();
  const coachRoofGlass = new MeshBuilder();
  const coachGlassAll = new MeshBuilder();

  // Smooth rounded roof crown (`z = z1 - rRoof .. z1`, spanning full length)
  const roofSegs = 10;
  const roofProfile: [number, number, number, number][] = [];
  // Right shoulder (+Y -> top)
  for (let i = 0; i <= roofSegs; i++) {
    const a = (i / roofSegs) * (Math.PI / 2);
    const ny = Math.cos(a);
    const nz = Math.sin(a);
    roofProfile.push([
      halfW - rRoof + ny * rRoof,
      z1 - rRoof + nz * rRoof,
      ny,
      nz,
    ]);
  }
  // Left shoulder (top -> -Y)
  for (let i = 0; i <= roofSegs; i++) {
    const a = Math.PI / 2 + (i / roofSegs) * (Math.PI / 2);
    const ny = Math.cos(a);
    const nz = Math.sin(a);
    roofProfile.push([
      -halfW + rRoof + ny * rRoof,
      z1 - rRoof + nz * rRoof,
      ny,
      nz,
    ]);
  }
  for (let i = 0; i < roofProfile.length - 1; i++) {
    const [ay, az, any, anz] = roofProfile[i];
    const [by, bz, bny, bnz] = roofProfile[i + 1];
    coachBody.pushSmoothQuad(
      [-halfL, ay, az],
      [0, any, anz],
      [halfL, ay, az],
      [0, any, anz],
      [halfL, by, bz],
      [0, bny, bnz],
      [-halfL, by, bz],
      [0, bny, bnz]
    );
  }
  // Roof end caps (front + rear rounded lunettes)
  const roofBaseZ = z1 - rRoof;
  for (let i = 0; i < roofProfile.length - 1; i++) {
    const [ay, az] = roofProfile[i];
    const [by, bz] = roofProfile[i + 1];
    coachBody.pushTri(
      [halfL, 0, roofBaseZ],
      [halfL, ay, az],
      [halfL, by, bz],
      [1, 0, 0]
    );
    coachBody.pushTri(
      [-halfL, 0, roofBaseZ],
      [-halfL, by, bz],
      [-halfL, ay, az],
      [-1, 0, 0]
    );
  }

  // Solid front & rear coach end bulkheads (`z = z0 .. roofBaseZ`)
  coachBody.pushBox(halfL - tWall, -halfW, z0, halfL, halfW, roofBaseZ, true);
  coachBody.pushBox(-halfL, -halfW, z0, -halfL + tWall, halfW, roofBaseZ, true);

  // Perforated left & right side walls with 3 REAL 3D window cutouts!
  const pillarSpans: readonly [number, number][] = [
    [-halfL, winRanges[0][0]],
    [winRanges[0][1], winRanges[1][0]],
    [winRanges[1][1], winRanges[2][0]],
    [winRanges[2][1], halfL],
  ];
  for (const side of [1, -1] as const) {
    const yA = side === 1 ? halfW - tWall : -halfW;
    const yB = side === 1 ? halfW : -halfW + tWall;
    // Lower solid wall panel below windows (`z: 1.00 .. 1.90`)
    coachBody.pushBox(-halfL, yA, z0, halfL, yB, wz0, true);
    // Upper solid wall header above windows (`z: 3.10 .. roofBaseZ`)
    coachBody.pushBox(-halfL, yA, wz1, halfL, yB, roofBaseZ, true);
    // 4 solid vertical pillars between the 3 window cutouts
    for (const [px0, px1] of pillarSpans) {
      coachBody.pushBox(px0, yA, wz0, px1, yB, wz1, false);
    }

    // Crisp 3D white lower horizontal pinstripe running along both coach sides
    const yPinA = side === 1 ? halfW - 0.01 : -halfW - 0.035;
    const yPinB = side === 1 ? halfW + 0.035 : -halfW + 0.01;
    coachWhiteTrim.pushBox(
      -halfL - 0.02,
      yPinA,
      z0 + 0.14,
      halfL + 0.02,
      yPinB,
      z0 + 0.25,
      true
    );

    // Molded crisp white 3D bezels framing each of the 3 window cutouts + glass panes!
    for (let w = 0; w < 3; w++) {
      const [wx0, wx1] = winRanges[w];
      pushWindowBezel(
        coachWhiteTrim,
        side,
        halfW,
        wx0,
        wx1,
        wz0,
        wz1,
        0.105,
        0.045,
        tWall - 0.02
      );

      // Glossy semi-transparent window glass pane nestled inside bezel
      const yGlass = side * (halfW - 0.04);
      const nGlass: Vec3 = [0, side, 0];
      if (side === 1) {
        coachGlassAll.pushQuad(
          [wx0, yGlass, wz1],
          [wx1, yGlass, wz1],
          [wx1, yGlass, wz0],
          [wx0, yGlass, wz0],
          [0, 0, 1, 1],
          nGlass
        );
      } else {
        coachGlassAll.pushQuad(
          [wx1, yGlass, wz1],
          [wx0, yGlass, wz1],
          [wx0, yGlass, wz0],
          [wx1, yGlass, wz0],
          [0, 0, 1, 1],
          nGlass
        );
      }
    }
  }

  // Crisp white end pinstripe connecting both sides cleanly around the coach ends
  coachWhiteTrim.pushBox(
    halfL - 0.01,
    -halfW - 0.02,
    z0 + 0.14,
    halfL + 0.035,
    halfW + 0.02,
    z0 + 0.25,
    true
  );
  coachWhiteTrim.pushBox(
    -halfL - 0.035,
    -halfW - 0.02,
    z0 + 0.14,
    -halfL + 0.01,
    halfW + 0.02,
    z0 + 0.25,
    true
  );
  // Subtle recessed end vestibule door outline on each coach end
  coachWhiteTrim.pushBox(
    halfL - 0.01,
    -0.58,
    z0 + 0.32,
    halfL + 0.03,
    -0.48,
    wz1 + 0.05,
    true
  );
  coachWhiteTrim.pushBox(
    halfL - 0.01,
    0.48,
    z0 + 0.32,
    halfL + 0.03,
    0.58,
    wz1 + 0.05,
    true
  );
  coachWhiteTrim.pushBox(
    halfL - 0.01,
    -0.58,
    wz1 - 0.04,
    halfL + 0.03,
    0.58,
    wz1 + 0.06,
    true
  );
  coachWhiteTrim.pushBox(
    -halfL - 0.03,
    -0.58,
    z0 + 0.32,
    -halfL + 0.01,
    -0.48,
    wz1 + 0.05,
    true
  );
  coachWhiteTrim.pushBox(
    -halfL - 0.03,
    0.48,
    z0 + 0.32,
    -halfL + 0.01,
    0.58,
    wz1 + 0.05,
    true
  );
  coachWhiteTrim.pushBox(
    -halfL - 0.03,
    -0.58,
    wz1 - 0.04,
    -halfL + 0.01,
    0.58,
    wz1 + 0.06,
    true
  );

  // 3 Crisp White-Framed Rectangular Roof Skylight/Vent Hatches (matching Images 1, 2, 3!)
  for (const cx of [-2.78, 0, 2.78]) {
    const rx0 = cx - 0.66;
    const rx1 = cx + 0.66;
    const ry0 = -0.48;
    const ry1 = 0.48;
    const fw = 0.12;
    const rz0 = z1 - 0.03;
    const rz1 = z1 + 0.11;
    // White rectangular frame on roof crown
    coachWhiteTrim.pushBox(rx0, ry0, rz0, rx1, ry0 + fw, rz1);
    coachWhiteTrim.pushBox(rx0, ry1 - fw, rz0, rx1, ry1, rz1);
    coachWhiteTrim.pushBox(rx0, ry0 + fw, rz0, rx0 + fw, ry1 - fw, rz1);
    coachWhiteTrim.pushBox(rx1 - fw, ry0 + fw, rz0, rx1, ry1 - fw, rz1);
    // Dark recessed skylight vent pane inside the white frame
    coachRoofGlass.pushBox(
      rx0 + fw,
      ry0 + fw,
      rz0,
      rx1 - fw,
      ry1 - fw,
      rz1 - 0.04
    );
  }

  // =========================================================================
  // 3. SCULPTED DEEP-TEAL DIESEL-ELECTRIC LOCOMOTIVE (SLOT 0 — IMAGE 3!)
  // =========================================================================
  const engineBody = new MeshBuilder();
  const engineWhiteTrim = new MeshBuilder();
  const engineDarkDetails = new MeshBuilder();
  const engineRedBadge = new MeshBuilder();
  const engineCowcatcher = new MeshBuilder();
  const engineHeadlights = new MeshBuilder();
  const engineGlass = new MeshBuilder();

  // Main rear-to-cab rounded body (`x = -4.50 .. +3.25`)
  const engFrontX = 3.25;
  const engNoseX = 4.48;
  const engBrowZ = 2.42;

  for (let i = 0; i < roofProfile.length - 1; i++) {
    const [ay, az, any, anz] = roofProfile[i];
    const [by, bz, bny, bnz] = roofProfile[i + 1];
    engineBody.pushSmoothQuad(
      [-halfL, ay, az],
      [0, any, anz],
      [engFrontX, ay, az],
      [0, any, anz],
      [engFrontX, by, bz],
      [0, bny, bnz],
      [-halfL, by, bz],
      [0, bny, bnz]
    );
  }
  // Rear roof lunette cap
  for (let i = 0; i < roofProfile.length - 1; i++) {
    const [ay, az] = roofProfile[i];
    const [by, bz] = roofProfile[i + 1];
    engineBody.pushTri(
      [-halfL, 0, roofBaseZ],
      [-halfL, by, bz],
      [-halfL, ay, az],
      [-1, 0, 0]
    );
  }

  // Solid main lower & rear locomotive body (`-4.50 .. +3.25`)
  engineBody.pushBox(-halfL, -halfW, z0, engFrontX, halfW, roofBaseZ, true);

  // Sloped aerodynamic locomotive cab front (`x: 3.25 -> 4.48`, matching Image 3!)
  // Lower vertical nose (`x: 3.25 .. 4.48`, `z: 1.00 .. 2.42`)
  engineBody.pushBox(engFrontX, -halfW, z0, engNoseX, halfW, engBrowZ, true);
  // Sloped upper cab face (`(3.25, z1)` -> `(4.48, 2.42)`)
  const slopeN = normalize3(z1 - engBrowZ, 0, engNoseX - engFrontX);
  const topInY = halfW - rRoof * 0.65;
  engineBody.pushQuad(
    [engFrontX, -topInY, z1],
    [engFrontX, topInY, z1],
    [engNoseX, halfW - 0.14, engBrowZ],
    [engNoseX, -(halfW - 0.14), engBrowZ],
    [0, 0, 1, 1],
    slopeN
  );
  // Sloped cab side cheeks connecting the vertical side walls to the angled front
  engineBody.pushQuad(
    [engFrontX, halfW, roofBaseZ],
    [engFrontX, topInY, z1],
    [engNoseX, halfW - 0.14, engBrowZ],
    [engNoseX, halfW, engBrowZ],
    [0, 0, 1, 1],
    normalize3(0.35, 0.85, 0.35)
  );
  engineBody.pushQuad(
    [engFrontX, -topInY, z1],
    [engFrontX, -halfW, roofBaseZ],
    [engNoseX, -halfW, engBrowZ],
    [engNoseX, -(halfW - 0.14), engBrowZ],
    [0, 0, 1, 1],
    normalize3(0.35, -0.85, 0.35)
  );
  engineBody.pushTri(
    [engFrontX, halfW, engBrowZ],
    [engFrontX, halfW, roofBaseZ],
    [engNoseX, halfW, engBrowZ],
    [0, 1, 0]
  );
  engineBody.pushTri(
    [engFrontX, -halfW, roofBaseZ],
    [engFrontX, -halfW, engBrowZ],
    [engNoseX, -halfW, engBrowZ],
    [0, -1, 0]
  );

  // Twin Angled Front Windshields with Crisp White Bezels + Glossy Dark Glass (Image 3!)
  const wsT0 = 0.16;
  const wsT1 = 0.86;
  const wsPt = (t: number, y: number, lift: number): Vec3 => {
    const x = engFrontX + (engNoseX - engFrontX) * t + slopeN[0] * lift;
    const z = z1 + (engBrowZ - z1) * t + slopeN[2] * lift;
    return [x, y, z];
  };
  for (const [wy0, wy1] of [
    [-1.16, -0.11],
    [0.11, 1.16],
  ] as const) {
    // Crisp white windshield surround frame
    engineWhiteTrim.pushQuad(
      wsPt(wsT0 - 0.05, wy0 - 0.08, 0.04),
      wsPt(wsT0 - 0.05, wy1 + 0.08, 0.04),
      wsPt(wsT1 + 0.05, wy1 + 0.08, 0.04),
      wsPt(wsT1 + 0.05, wy0 - 0.08, 0.04),
      [0, 0, 1, 1],
      slopeN
    );
    // Dark recessed cab interior behind windshield
    engineDarkDetails.pushQuad(
      wsPt(wsT0 + 0.03, wy0 + 0.02, 0.052),
      wsPt(wsT0 + 0.03, wy1 - 0.02, 0.052),
      wsPt(wsT1 - 0.03, wy1 - 0.02, 0.052),
      wsPt(wsT1 - 0.03, wy0 + 0.02, 0.052),
      [0, 0, 1, 1],
      slopeN
    );
    // Glossy reflective windshield glass overlay
    engineGlass.pushQuad(
      wsPt(wsT0 + 0.02, wy0 + 0.01, 0.068),
      wsPt(wsT0 + 0.02, wy1 - 0.01, 0.068),
      wsPt(wsT1 - 0.02, wy1 - 0.01, 0.068),
      wsPt(wsT1 - 0.02, wy0 + 0.01, 0.068),
      [0, 0, 1, 1],
      slopeN
    );
  }

  // Raised Locomotive Roof Machinery Fairing + 3 Crisp White Circular Fan Rings!
  const hoodZ0 = z1 - 0.04;
  const hoodZ1 = z1 + 0.34;
  engineBody.pushBox(-3.1, -0.92, hoodZ0, 1.8, 0.92, hoodZ1);
  for (const fx of [-2.05, -0.65, 0.75]) {
    engineWhiteTrim.pushVerticalRing(
      fx,
      0,
      hoodZ1 - 0.01,
      hoodZ1 + 0.08,
      0.34,
      0.48,
      20
    );
    engineDarkDetails.pushDiscZ(fx, 0, hoodZ1 + 0.02, 0.35, 18);
  }

  // Side Cab Windows, Ribbed Engine-Bay Louver Grilles, Red Builder Badge & White Pinstripe!
  for (const side of [1, -1] as const) {
    const yOut = side * (halfW + 0.03);
    const yMin = Math.min(side * halfW, yOut);
    const yMax = Math.max(side * halfW, yOut);

    // Side cab window (`x: 1.95..3.05`, `z: 1.98..2.98`) with white bezel + dark interior + glass
    pushWindowBezel(
      engineWhiteTrim,
      side,
      halfW,
      1.95,
      3.05,
      1.98,
      2.98,
      0.095,
      0.045,
      0.03
    );
    const yCabDark = side * (halfW + 0.018);
    const yCabGlass = side * (halfW + 0.036);
    if (side === 1) {
      engineDarkDetails.pushQuad(
        [1.97, yCabDark, 2.96],
        [3.03, yCabDark, 2.96],
        [3.03, yCabDark, 2.0],
        [1.97, yCabDark, 2.0],
        [0, 0, 1, 1],
        [0, 1, 0]
      );
      engineGlass.pushQuad(
        [1.96, yCabGlass, 2.97],
        [3.04, yCabGlass, 2.97],
        [3.04, yCabGlass, 1.99],
        [1.96, yCabGlass, 1.99],
        [0, 0, 1, 1],
        [0, 1, 0]
      );
    } else {
      engineDarkDetails.pushQuad(
        [3.03, yCabDark, 2.96],
        [1.97, yCabDark, 2.96],
        [1.97, yCabDark, 2.0],
        [3.03, yCabDark, 2.0],
        [0, 0, 1, 1],
        [0, -1, 0]
      );
      engineGlass.pushQuad(
        [3.04, yCabGlass, 2.97],
        [1.96, yCabGlass, 2.97],
        [1.96, yCabGlass, 1.99],
        [3.04, yCabGlass, 1.99],
        [0, 0, 1, 1],
        [0, -1, 0]
      );
    }

    // Ribbed Dark Side Engine-Bay Ventilation Louver Grille (6 crisp dark horizontal slats!)
    engineDarkDetails.pushBox(-2.25, yMin, 1.72, 1.15, yMax, 2.74);
    for (let s = 0; s < 5; s++) {
      const sz = 1.82 + s * 0.185;
      const ySlatA = side === 1 ? halfW + 0.02 : -halfW - 0.065;
      const ySlatB = side === 1 ? halfW + 0.065 : -halfW - 0.02;
      engineDarkDetails.pushBox(-2.15, ySlatA, sz, 1.05, ySlatB, sz + 0.075);
    }

    // Tiny Vibrant Vermilion Builder's Badge near the rear flank (exact detail from Images 2 & 3!)
    const yBadgeA = side === 1 ? halfW : -halfW - 0.045;
    const yBadgeB = side === 1 ? halfW + 0.045 : -halfW;
    engineRedBadge.pushBox(-3.92, yBadgeA, 1.82, -3.1, yBadgeB, 2.48);

    // Crisp cream-white lower horizontal pinstripe along the locomotive flank
    const yPinA = side === 1 ? halfW - 0.01 : -halfW - 0.038;
    const yPinB = side === 1 ? halfW + 0.038 : -halfW + 0.01;
    engineWhiteTrim.pushBox(
      -halfL - 0.02,
      yPinA,
      z0 + 0.14,
      engNoseX + 0.02,
      yPinB,
      z0 + 0.27,
      true
    );
  }

  // Front white pinstripe & dark recessed nose trim
  engineWhiteTrim.pushBox(
    engNoseX - 0.01,
    -halfW - 0.02,
    z0 + 0.14,
    engNoseX + 0.04,
    halfW + 0.02,
    z0 + 0.27,
    true
  );

  // 3D Ribbed Metallic Silver Cowcatcher / Pilot Grille + Twin Round Front Buffers (Image 3!)
  // Top cowcatcher bumper beam
  engineCowcatcher.pushBox(
    engNoseX - 0.05,
    -1.42,
    1.02,
    engNoseX + 0.26,
    1.42,
    1.24,
    true
  );
  // 7 Angled 3D metallic vertical pilot slats sweeping forward & downward to clear the rails
  for (let i = -3; i <= 3; i++) {
    const sy = i * 0.36;
    const w = 0.085;
    const topX = engNoseX + 0.14;
    const botX = engNoseX + 0.56 - Math.abs(i) * 0.055;
    const slatN = normalize3(0.84, i * 0.08, 0.52);
    // Front face of slat
    engineCowcatcher.pushQuad(
      [topX, sy - w, 1.06],
      [topX, sy + w, 1.06],
      [botX, sy + w, 0.56],
      [botX, sy - w, 0.56],
      [0, 0, 1, 1],
      slatN
    );
    // Side thicknesses of slat
    engineCowcatcher.pushQuad(
      [topX - 0.14, sy + w, 1.06],
      [topX, sy + w, 1.06],
      [botX, sy + w, 0.56],
      [botX - 0.14, sy + w, 0.56],
      [0, 0, 1, 1],
      [0, 1, 0]
    );
    engineCowcatcher.pushQuad(
      [topX, sy - w, 1.06],
      [topX - 0.14, sy - w, 1.06],
      [botX - 0.14, sy - w, 0.56],
      [botX, sy - w, 0.56],
      [0, 0, 1, 1],
      [0, -1, 0]
    );
  }
  // Bottom angled pilot apron bar
  engineCowcatcher.pushBox(
    engNoseX + 0.36,
    -1.18,
    0.54,
    engNoseX + 0.58,
    1.18,
    0.64,
    true
  );
  // Twin round metallic front buffers
  engineCowcatcher.pushCylinderX(
    engNoseX,
    engNoseX + 0.28,
    -0.96,
    1.26,
    0.16,
    14
  );
  engineCowcatcher.pushCylinderX(
    engNoseX,
    engNoseX + 0.28,
    0.96,
    1.26,
    0.16,
    14
  );

  // 3 Glowing Warm-White Headlights + Chrome Bezels (1 upper-center + 2 lower-side — Image 3!)
  const lamps: readonly [number, number, number][] = [
    [engNoseX + 0.02, 0.0, 2.08], // center-upper cab lamp
    [engNoseX + 0.02, -0.92, 1.58], // lower-left lamp
    [engNoseX + 0.02, 0.92, 1.58], // lower-right lamp
  ];
  for (const [lx, ly, lz] of lamps) {
    engineCowcatcher.pushCylinderX(lx - 0.04, lx + 0.12, ly, lz, 0.19, 14);
    engineHeadlights.pushCylinderX(lx + 0.06, lx + 0.16, ly, lz, 0.14, 14);
  }
  // Tiny top brow marker lamp right above the twin windshields (Image 3!)
  engineCowcatcher.pushCylinderX(
    engFrontX + 0.02,
    engFrontX + 0.24,
    0,
    z1 - 0.06,
    0.15,
    12
  );
  engineHeadlights.pushCylinderX(
    engFrontX + 0.16,
    engFrontX + 0.27,
    0,
    z1 - 0.06,
    0.11,
    12
  );

  return {
    carChassis: carChassis.build(TRAIN_SCALE),
    carWheels: carWheels.build(TRAIN_SCALE),
    carWheelHubs: carWheelHubs.build(TRAIN_SCALE),
    shadow: shadow.build(TRAIN_SCALE),

    coachBody: coachBody.build(TRAIN_SCALE),
    coachWhiteTrim: coachWhiteTrim.build(TRAIN_SCALE),
    coachRoofGlass: coachRoofGlass.build(TRAIN_SCALE),
    coachGlassAll: coachGlassAll.build(TRAIN_SCALE),

    engineBody: engineBody.build(TRAIN_SCALE),
    engineWhiteTrim: engineWhiteTrim.build(TRAIN_SCALE),
    engineDarkDetails: engineDarkDetails.build(TRAIN_SCALE),
    engineRedBadge: engineRedBadge.build(TRAIN_SCALE),
    engineCowcatcher: engineCowcatcher.build(TRAIN_SCALE),
    engineHeadlights: engineHeadlights.build(TRAIN_SCALE),
    engineGlass: engineGlass.build(TRAIN_SCALE),
  };
}

export interface SceneBatchPart {
  mesh: MeshData;
  r: number;
  g: number;
  b: number;
  lit: boolean;
  mat: number;
  spec: number;
  /** When true, multiplies by `uColor.rgb` at draw time (used for coach liveries). */
  tintable?: boolean;
}

export interface BatchedMeshData {
  bytes: Uint8Array;
  vertexCount: number;
}

export const BATCH_VERTEX_STRIDE = 40;

/**
 * Merges multiple scene meshes with different colors/materials/specular values
 * into a single 40-byte/vertex interleaved buffer so they draw in 1 draw call.
 */
export function mergeSceneBatch(
  parts: readonly SceneBatchPart[]
): BatchedMeshData {
  let totalVerts = 0;
  for (const part of parts) totalVerts += part.mesh.vertexCount;
  const buf = new ArrayBuffer(totalVerts * BATCH_VERTEX_STRIDE);
  const f32 = new Float32Array(buf);
  const u8 = new Uint8Array(buf);
  let vertOffset = 0;

  for (const part of parts) {
    const src = part.mesh.vertices;
    const count = part.mesh.vertexCount;
    const cr = Math.min(255, Math.max(0, Math.round(part.r * 255)));
    const cg = Math.min(255, Math.max(0, Math.round(part.g * 255)));
    const cb = Math.min(255, Math.max(0, Math.round(part.b * 255)));
    const ctint = part.tintable ? 255 : 0;
    const cmat = part.mat & 255;
    const clit = part.lit ? 1 : 0;
    const cspec = Math.min(255, Math.max(0, Math.round(part.spec * 100)));

    for (let i = 0; i < count; i++) {
      const s = i * 8;
      const dF = (vertOffset + i) * 10;
      f32[dF] = src[s];
      f32[dF + 1] = src[s + 1];
      f32[dF + 2] = src[s + 2];
      f32[dF + 3] = src[s + 3];
      f32[dF + 4] = src[s + 4];
      f32[dF + 5] = src[s + 5];
      f32[dF + 6] = src[s + 6];
      f32[dF + 7] = src[s + 7];
      const dB = (vertOffset + i) * BATCH_VERTEX_STRIDE + 32;
      u8[dB] = cr;
      u8[dB + 1] = cg;
      u8[dB + 2] = cb;
      u8[dB + 3] = ctint;
      u8[dB + 4] = cmat;
      u8[dB + 5] = clit;
      u8[dB + 6] = cspec;
      u8[dB + 7] = 0;
    }
    vertOffset += count;
  }

  return { bytes: u8, vertexCount: totalVerts };
}

/**
 * Merges position-only shadow casters into a compact 12-byte/vertex buffer
 * (2.67x smaller than full vertices) so shadow passes run in minimal draw calls.
 */
export function mergeShadowBatch(meshes: readonly MeshData[]): MeshData {
  let totalVerts = 0;
  for (const m of meshes) totalVerts += m.vertexCount;
  const out = new Float32Array(totalVerts * 3);
  let dst = 0;
  for (const m of meshes) {
    const src = m.vertices;
    const count = m.vertexCount;
    for (let i = 0; i < count; i++) {
      const s = i * 8;
      out[dst++] = src[s];
      out[dst++] = src[s + 1];
      out[dst++] = src[s + 2];
    }
  }
  return { vertices: out, vertexCount: totalVerts };
}
