import {
  type BufferGeometry,
  Mesh,
  type Object3D,
  type ShaderMaterial,
  Vector3,
} from "three";

/** Cells along each side of a grid. */
const CELLS = 512;
/** How far each grid reaches from the middle of the city, in metres. */
const REACHES = [1800, 6000, 22000];

interface Grid {
  reach: number;
  cell: number;
  heights: Float32Array;
}

/** The true size of a mesh whose corners are stored as whole numbers. */
function scaleOf(mesh: Mesh) {
  const { uniforms } = mesh.material as Partial<ShaderMaterial>;
  const scale: unknown = uniforms?.uScale?.value;
  return scale instanceof Vector3 ? scale : new Vector3(1, 1, 1);
}

function raise(grid: Grid, column: number, row: number, height: number) {
  if (column < 0 || row < 0 || column >= CELLS || row >= CELLS) return;
  const at = row * CELLS + column;
  if (height > grid.heights[at]) grid.heights[at] = height;
}

/** Lays one triangle on a grid, keeping the highest ground in each cell. */
function lay(grid: Grid, a: Vector3, b: Vector3, c: Vector3) {
  const { reach, cell } = grid;
  const place = (value: number) => (value + reach) / cell - 0.5;
  const ax = place(a.x);
  const az = place(a.z);
  const bx = place(b.x);
  const bz = place(b.z);
  const cx = place(c.x);
  const cz = place(c.z);
  const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
  const right = Math.min(CELLS - 1, Math.floor(Math.max(ax, bx, cx)));
  const top = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
  const bottom = Math.min(CELLS - 1, Math.floor(Math.max(az, bz, cz)));
  raise(grid, Math.round(ax), Math.round(az), a.y);
  raise(grid, Math.round(bx), Math.round(bz), b.y);
  raise(grid, Math.round(cx), Math.round(cz), c.y);
  const area = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(area) < 1e-9) return;
  for (let row = top; row <= bottom; row++) {
    for (let column = left; column <= right; column++) {
      const x = column - cx;
      const z = row - cz;
      const u = ((bz - cz) * x + (cx - bx) * z) / area;
      const v = ((cz - az) * x + (ax - cx) * z) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      raise(grid, column, row, u * a.y + v * b.y + (1 - u - v) * c.y);
    }
  }
}

function layMesh(grids: Grid[], mesh: Mesh) {
  const geometry = mesh.geometry as BufferGeometry;
  const { index } = geometry;
  const position = geometry.getAttribute("position");
  if (!index || !position) return;
  const scale = scaleOf(mesh);
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  const start = geometry.drawRange.start;
  const end = Math.min(index.count, start + geometry.drawRange.count);
  for (let i = start; i + 2 < end; i += 3) {
    corners.forEach((corner, k) => {
      corner.fromBufferAttribute(position, index.getX(i + k));
      corner.multiply(scale).applyMatrix4(mesh.matrixWorld);
    });
    const [a, b, c] = corners;
    for (const grid of grids) lay(grid, a, b, c);
  }
}

/**
 * Reads how high the ground stands everywhere, from the land the city is
 * already drawn with: finely near the middle, coarser further out. The camera
 * uses it to stay above hills and mountains.
 */
export function readGround(city: Object3D) {
  const land: Mesh[] = [];
  city.updateWorldMatrix(true, true);
  city.traverse((object) => {
    if (object instanceof Mesh && /^land\b/.test(object.name)) {
      land.push(object);
    }
  });
  const grids = REACHES.map((reach) => ({
    reach,
    cell: (reach * 2) / CELLS,
    heights: new Float32Array(CELLS * CELLS).fill(-Infinity),
  }));
  for (const mesh of land) layMesh(grids, mesh);

  const read = ({ reach, cell, heights }: Grid, x: number, z: number) => {
    const column = (x + reach) / cell - 0.5;
    const row = (z + reach) / cell - 0.5;
    const i = Math.floor(column);
    const j = Math.floor(row);
    if (i < 0 || j < 0 || i > CELLS - 2 || j > CELLS - 2) return null;
    const at = (di: number, dj: number) => heights[(j + dj) * CELLS + i + di];
    const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
    if (Math.min(a, b, c, d) === -Infinity) return null;
    const u = column - i;
    const v = row - j;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };

  /** Height of the ground in metres, or 0 where there is only water. */
  return (x: number, z: number) => {
    for (const grid of grids) {
      const height = read(grid, x, z);
      if (height !== null) return Math.max(0, height);
    }
    return 0;
  };
}
