// The Taj Mahal, its garden, gate, mosque and river, and the town around them, for any Three.js scene.
//   const t = await createTaj(renderer, { base: '/cities/taj-mahal/' }); scene.add(t.group);
//   each frame: t.update(camera, seconds);
// The group is Y-up and in metres. Origin: the middle of the tomb, at river level. East is +X, the garden is towards +Z (south).
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import { take as fetch } from '../early';
import { squash, family } from '../squash.js';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, trees: 4500,  far: 2000,  mirrorTrees: 260,  leafy: false, aniso: 2, lod: 1.25, small: true },
  medium: { name: 'medium', dpr: 1.75, trees: 7000,  far: 3000,  mirrorTrees: 500,  leafy: true,  aniso: 4, lod: 1.0,  small: true },
  high:   { name: 'high',   dpr: 1.5,   trees: 42000, far: 26000, mirrorTrees: 2500, leafy: true,  aniso: 8, lod: .45,  small: false },
};
export function detectTier(gl) {
  const ext = gl?.getExtension('WEBGL_debug_renderer_info'), chip = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(chip)) return 'low';
  const m = navigator.deviceMemory, coarse = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (typeof m === 'number' && m <= 4) return 'low';
  if (coarse) return typeof m === 'number' && cores <= 6 ? 'low' : 'medium';
  if (/intel/i.test(chip) && !/iris|arc|xe/i.test(chip)) return 'medium';
  return cores <= 2 ? 'medium' : 'high';
}
// Packed files are plain gzip under a neutral name, so no server or browser unpacks them on the way.
const gunzip = async r => new Uint8Array(await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
// Hands the page back to the browser between heavy steps, so a tilting card or a drawing ring never stutters while the city loads.
const breathe = () => new Promise(r => setTimeout(r, 34));
const rad = Math.PI / 180, toward = (az, el) => new THREE.Vector3(Math.sin(az * rad) * Math.cos(el * rad), Math.cos(az * rad) * Math.cos(el * rad), Math.sin(el * rad));

export async function createTaj(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext(), fam = compressed ? family(gl) : null;
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = gl.getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  let stage = 'first/', got = 0, gpu = 0; const get = async n => { const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.blob(); onProgress(Math.min(1, ++got / 13)); return new Response(b); }; // thirteen files in the first pack
  const setup = (t, { repeat = false, mip = true, aniso = 16 } = {}) => { t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const bmp = async (n, flip, w, h) => createImageBitmap(await (await get(stage + n + '.webp')).blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, true, ...(T.small && o.small || [])), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; if (o.one) t.format = THREE.RedFormat; gpu += b.width * b.height * (o.one ? 1 : 4) * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // Light travels as grey pictures stacked on top of each other, because colour compression would smear one small patch of light into its neighbours.
  const stack = async (n, parts, flip, scale = 1) => { const b = await bmp(n, false), H = b.height / parts, w = b.width * scale, h = H * scale, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(w * h * parts); for (let k = 0; k < parts; k++) { if (k) await breathe(); x.setTransform(1, 0, 0, flip ? -1 : 1, 0, flip ? h : 0); x.drawImage(b, 0, H * k, b.width, H, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) a[i * parts + k] = d[i * 4]; } b.close(); const t = new THREE.DataTexture(a, w, h, parts === 2 ? THREE.RGFormat : THREE.RGBAFormat); t.generateMipmaps = false; gpu += a.length; return setup(t, { mip: false, aniso: 1 }); };
  // The big pictures are packed on the graphics chip as they arrive, one after the other: an eighth of the memory, and it never piles up.
  let line = Promise.resolve(); const packed = async (n, o, set) => { const b = await bmp(n, false); return line = line.then(async () => { await breathe(); const q = await squash(renderer, b, fam, o); gpu += q.bytes; return setup(q.texture, set); }); };
  const meta = await get('meta.json').then(r => r.json());
  const sheet = async (n, count, cols, s) => { const b = await bmp(n, false), q = b.width / cols, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(s * s * 4 * count); for (let i = 0; i < count; i++) { x.setTransform(1, 0, 0, -1, 0, s); x.drawImage(b, i % cols * q, (i / cols | 0) * q, q, q, 0, 0, s, s); a.set(x.getImageData(0, 0, s, s).data, i * s * s * 4); } b.close(); const t = new THREE.DataArrayTexture(a, s, s, count); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpu += a.length * 1.333; return setup(t, { repeat: true }); };
  // The opening view comes first, with the biggest pictures at half their size. `refine` brings them full size.
  const PICS = { fine: () => fam ? packed('fine', { cols: 3, rows: 3, layers: meta.fine.length }, { repeat: true }) : sheet('fine', meta.fine.length, 3, 512), coarse: () => fam ? packed('coarse', { cols: 5, rows: 6, layers: meta.coarse.length }, { repeat: true }) : sheet('coarse', meta.coarse.length, 5, 512), plants: () => fam ? packed('plants', { kind: 'rgba' }, { aniso: 2 }) : pic('plants', { aniso: 2 }) }, live = {};
  const keepPic = n => PICS[n]().then(t => (live[n] = t));
  const [blob, fine, coarse, light, near, nearsky, shade, mat, ground, ripple, cloud, plants] = await Promise.all([get('first/scene.pack').then(gunzip), keepPic('fine'), keepPic('coarse'), stack('light', 4, false), stack('near', 2, true, T.small ? .75 : 1), pic('nearsky', { mip: false, one: true, aniso: 1 }), pic('shade', { mip: false, one: true, aniso: 1, small: [1024, 1024] }), pic('mat', { aniso: 4, small: [1024, 1024] }), pic('base', { aniso: 4, small: [512, 512] }), pic('ripple', { repeat: true }), pic('cloud', { repeat: true, aniso: 1, small: [512, 256] }), keepPic('plants')]);
  signal?.throwIfAborted();
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n), dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const SUN = [new THREE.Vector3(1.52, 1.24, .90), new THREE.Vector3(0, 0, 0)], SKY = [new THREE.Vector3(.395, .455, .545), new THREE.Vector3(.105, .130, .190)], MOON = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(.370, .430, .555)];
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: toward(232, 27) }, uMoon: { value: toward(146, 50) }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: SUN[0].clone() }, uKL: { value: SKY[0].clone() }, uML: { value: MOON[0].clone() }, uPl: { value: meta.plane }, uGlow: { value: dark }, uShade: { value: shade }, uNear: { value: near }, uSkyAo: { value: nearsky }, uFine: { value: fine }, uCoarse: { value: coarse }, uLight: { value: light } };
  const code = n => { const i = meta.fine.indexOf(n); return i >= 0 ? i : meta.fine.length + meta.coarse.indexOf(n); }, metres = n => meta.size[meta.coarse.indexOf(n)][0];
  const defines = { NICH_: code('niche'), BLOC_: code('block'), PLIN_: code('plinth'), MFLO_: code('mfloor'), GOLD_: code('gold'), MINA_: code('minar'), ROOF_: code('roof'), HOUS_: code('h1') };
  const group = new THREE.Group(); group.name = 'Taj Mahal'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mtl = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o, defines: { ...defines, ...(o.defines || {}) } });
  const flip = s => ({ uFlip: { value: s } }), put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const keep = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // soft edges must not make the canvas itself see-through
  // Corners and triangles travel as differences from the one before, byte by byte. Put them back together here.
  const corners = c => { const n = c.n, a = new Uint8Array(blob.buffer, blob.byteOffset + c.v, n * 20), o = new Int16Array(n * 10); for (let k = 0; k < 10; k++) { let v = 0; const p = k * n; for (let i = 0, j = k; i < n; i++, j += 10) { v = (v + (a[p + i] | a[p + i + n * 10] << 8)) << 16 >> 16; o[j] = v; } } return o; };
  const triangles = c => { const n = c.k, a = new Uint8Array(blob.buffer, blob.byteOffset + c.i, n * 4), o = c.big ? new Uint32Array(n) : new Uint16Array(n); let v = 0; for (let i = 0; i < n; i++) { const z = (a[i] | a[n + i] << 8 | a[2 * n + i] << 16 | a[3 * n + i] << 24) >>> 0; v += z & 1 ? -((z + 1) / 2) : z / 2; o[i] = v; } return o; };
  // The reflection is the same geometry drawn once more, upside down. No second render target, no extra memory.
  const chunks = [];
  for (const c of meta.hero) {
    const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(corners(c), 10); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('aU', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.setAttribute('aN', new THREE.InterleavedBufferAttribute(b, 2, 8)); g.setIndex(new THREE.BufferAttribute(triangles(c), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c.mid), c.r);
    const lite = new THREE.BufferGeometry(); for (const n in g.attributes) lite.setAttribute(n, g.attributes[n]); lite.setIndex(g.index); lite.boundingSphere = g.boundingSphere; lite.setDrawRange(0, c.lite);
    for (const s of [1, -1]) { const o = put(s > 0 ? g : lite, mtl(G.wallV, G.wallF, { uMid: { value: new THREE.Vector3(...c.mid) }, uSc: { value: c.s }, ...flip(s) }, { side: THREE.DoubleSide }), s > 0 ? 0 : -20, (s < 0 ? 'mirror ' : '') + c.name); o.userData = { c, g, lite, s }; chunks.push(o); }
  }
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.instanceCount = n; return q; };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, meta.land.v, meta.land.n * 4), 4)); g.setIndex(new THREE.BufferAttribute(view(Uint32Array, meta.land.i, meta.land.k), 1)); put(g, mtl(G.landV, G.landF, { uMat: { value: mat }, uBase: { value: ground }, uTile: { value: ['walk', 'lawn', 'mfloor', 'scrub', 'sand', 'bank', 'lane'].map(n => new THREE.Vector2(code(n), metres(n))) } }, { side: THREE.DoubleSide }), 10, 'ground'); }
  // How high the ground is, every 10 m, read off the ground mesh itself. Each spot keeps the highest value round it, so a steep bank between two spots cannot swallow the camera.
  const GN = 601, high = new Float32Array(GN * GN); {
    const v = view(Float32Array, meta.land.v, meta.land.n * 4), ix = view(Uint32Array, meta.land.i, meta.land.k), raw = new Float32Array(GN * GN);
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 4, b = ix[t + 1] * 4, c = ix[t + 2] * 4; if (v[a + 3] < 90) continue; const ax = v[a], ay = v[a + 1], bx = v[b], by = v[b + 1], cx = v[c], cy = v[c + 1], D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue;
      const lo = (p, q, r) => Math.max(0, Math.ceil((Math.min(p, q, r) + 3000) / 10 - 1e-6)), hi = (p, q, r) => Math.min(GN - 1, Math.floor((Math.max(p, q, r) + 3000) / 10 + 1e-6)), x1 = hi(ax, bx, cx), y1 = hi(ay, by, cy);
      for (let j = lo(ay, by, cy); j <= y1; j++) for (let i = lo(ax, bx, cx); i <= x1; i++) { const x = i * 10 - 3000, y = j * 10 - 3000, u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue; const k = j * GN + i; raw[k] = Math.max(raw[k], v[a + 2] + u * (v[b + 2] - v[a + 2]) + w * (v[c + 2] - v[a + 2])); }
      for (const p of [a, b, c]) if (Math.abs(v[p]) <= 3000 && Math.abs(v[p + 1]) <= 3000) { const k = Math.round((v[p + 1] + 3000) / 10) * GN + Math.round((v[p] + 3000) / 10); raw[k] = Math.max(raw[k], v[p + 2]); } }
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { let m = 0; for (let q = Math.max(0, j - 1); q <= Math.min(GN - 1, j + 1); q++) for (let p = Math.max(0, i - 1); p <= Math.min(GN - 1, i + 1); p++) m = Math.max(m, raw[q * GN + p]); high[j * GN + i] = m; } }
  // The levels of the monument: garden and court, terrace, marble platform. Each rises over a few metres outside its edge, so the camera is lifted and never jumps. Edges are x, south, north; then the height, the level outside, and the width of the rise.
  const LEVELS = [[151, -506, -56, 10.12, 0, 14], [151, -56, 56, 11.3, 0, 14], [48.5, -51.5, 48.5, 16.87, 11.3, 6], [11.5, -215.7, -192.5, 11.2, 10.12, 4]];
  const groundAt = (x, y) => { const u = Math.max(0, Math.min(GN - 1.001, (x + 3000) / 10)), w = Math.max(0, Math.min(GN - 1.001, (y + 3000) / 10)), i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j, k = j * GN + i; let h = (high[k] * (1 - f) + high[k + 1] * f) * (1 - g) + (high[k + GN] * (1 - f) + high[k + GN + 1] * f) * g; if (Math.abs(x) < 151 && y > -506 && y < 56) h = 0;
    for (const [X, s, n, top, low, wide] of LEVELS) { const d = Math.hypot(Math.max(0, Math.abs(x) - X), Math.max(0, s - y, y - n)); if (d < wide) { const t = d / wide; h = Math.max(h, top - (top - low) * t * t * (3 - 2 * t)); } } return h; };
  const inv = { value: new THREE.Matrix4() }, onRiver = { value: 0 }, onPool = { value: 1 }, over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mtl(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  { const g = new THREE.BufferGeometry(), r = 3000; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-r, 0, 0, r, 0, 0, r, r, 0, -r, r, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); put(g, mtl(G.planeV, G.riverF, { uRip: { value: ripple }, uCloud: { value: cloud }, uMirror: onRiver }, over), 50, 'river'); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, meta.pool.v, meta.pool.n * 3), 3)); put(g, mtl(G.planeV, G.poolF, { uRip: { value: ripple }, uCloud: { value: cloud }, uMirror: onPool }, over), 51, 'pools'); }
  // --- houses and trees, streamed: only what this view needs, never more than the budget
  const block = new THREE.BufferGeometry(); { const p = [], n = []; for (const [nx, ny] of [[1, 0], [0, 1]]) { const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z]; for (const v of [c(-1, 0), c(1, 0), c(1, 1), c(-1, 0), c(1, 1), c(-1, 1)]) { p.push(...v); n.push(nx, ny, 0); } for (const v of [c(-1, 0), c(1, 0), c(1, 1), c(-1, 0), c(1, 1), c(-1, 1)]) { p.push(...v); n.push(nx, ny, -1); } } for (const v of [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, -1, 1], [1, 1, 1], [-1, 1, 1]]) { p.push(...v); n.push(0, 0, 1); } block.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); block.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); }
  const card = new THREE.BufferGeometry(); card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
  const S = [], stream = (key, geo, words, cap, v, f, u, mirror, opt, weight) => {
    const M = meta[key], src = view(Int16Array, M.o, M.n * words), n = Math.min(cap, M.n), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(n * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (words > 4) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    put(g, mtl(v, f, { ...u, ...flip(1) }, opt), 5, key); let g2 = null, mm = null; if (mirror) { g2 = inst(geo, 0); for (const a in g.attributes) g2.setAttribute(a, g.attributes[a]); mm = put(g2, mtl(v, f, { ...u, ...flip(-1) }, opt), -10, key + ' mirror'); } S.push({ M, src, buf, g, g2, mm, words, cap: n, mirror, k: weight }); };
  stream('far', block, 8, T.far, G.farV, G.farF, { uGlass: { value: meta.glass.flat().map(a => new THREE.Vector4(...a)) } }, 0, { side: THREE.DoubleSide }, 1);
  stream('trees', card, 4, T.trees, G.treeV, G.treeF, { uPt: { value: plants }, uSize: { value: meta.plants } }, T.mirrorTrees, { side: THREE.DoubleSide, ...keep, ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) }, .8);
  root.updateMatrixWorld(true);
  const MAXT = 1400, local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(), pv = new THREE.Matrix4(), cone = new THREE.Frustum(), ball = new THREE.Sphere(), tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = new Uint16Array(MAXT); let turn = 0, stale = 0, first = true, river = null, sheen = 1;
  const pick = (cam, s) => { // choosing what to draw: nearest and biggest first, no memory allocated
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let n = 0;
    for (let i = 0; i < M.length && n < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 40) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } const d = Math.max(1, l - q[4]); let j = n - 1; tid[n] = i; dst[n] = d; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = n++; }
    let th = T.lod * .0042 * vf / .47; for (let t = 0; t < 16; t++) { let tot = 0; for (let i = 0; i < n; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k; let j = 0; while (j < 8 && e[j + 1] >= need) j++; const c = e[0] < need ? 0 : j === 8 ? q[1] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(c, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words; for (let i = 0; i < n; i++) { const c = order[i], q = M[tid[c]], m = Math.min(cnt[c], s.cap - o) * w; if (m <= 0) continue; const a = q[0] * w, b = o * w; for (let j = 0; j < m; j++) out[b + j] = s.src[a + j]; o += m / w; }
    s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; s.g.instanceCount = o; if (s.mm) s.g2.instanceCount = Math.min(o, s.mirror); };
  // --- night: the lamps of the town are fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const loadNight = () => night ??= (async () => { const was = stage; stage = 'full/'; const wait = pic('glow', { mip: false, one: true }); stage = was; const gw = await wait; U.uGlow.value = gw; const n = meta.lamps.n, sp = view(Float32Array, meta.lamps.o, n * 8), A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); B.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const g = inst(card, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); const o = put(g, mtl(G.lampV, G.lampF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), 62, 'lamps'); o.visible = false; o.updateMatrixWorld(true); extras.push(o); renderer.initTexture(gw); })().catch(e => { night = null; throw e; });
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(SUN[0], SUN[1], n); U.uKL.value.lerpVectors(SKY[0], SKY[1], n); U.uML.value.lerpVectors(MOON[0], MOON[1], n); for (const e of extras) e.visible = n > .02; };
  const path = [[0, -432, 10.12], [0, -389, 10.12], [0, -386.5, 10.5], [0, -351, 10.5], [0, -346, 10.14], [-4, -340, 10.12], [-13.7, -332, 10.12], [-13.7, -236, 10.12]], at = [0]; for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  // --- everything the opening view could do without: the same pictures at full size, one at a time with a rest between
  const refine = async (quiet = async () => {}) => {
    if (T.small || !fam) return; // phones and plain chips stay with the half-size ones
    for (const n of Object.keys(PICS)) { await quiet(); stage = 'full/'; const wait = PICS[n](); stage = 'first/'; const was = live[n], now = await wait; await quiet(); signal?.throwIfAborted(); root.traverse(o => { for (const v of Object.values(o.material?.uniforms ?? {})) if (v.value === was) v.value = now; }); live[n] = now; was.dispose(); }
  };
  const api = { group, tier: T, refine, nightFiles: [`${base}full/glow.webp`], prepareNight: () => loadNight(), meta, walkLength: at[at.length - 1], get gpuTextureBytes() { return gpu; }, get geometryBytes() { return blob.byteLength; }, eased: 0,
    /** For a machine that is still slow at its lowest sharpness: draw less, in steps. Returns false when there is nothing left to give. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S) if (s.k < 1) s.cap = Math.max(20, Math.round(s.cap * .62)); stale = S.length; return true; }, // fewer trees, never fewer buildings
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    /** The lowest the camera may go here, east and north in metres: a head above the ground, or the marble. */
    lowest(east, north) { return groundAt(east, north) + 1.7; },
    /** Height of the ground, or of the water, at a spot in the group's own space. Never below what is drawn there. */
    ground(x, z) { return groundAt(x, -z); },
    /** The walk from the forecourt through the gate into the garden: d metres along it, at ground level, in the group's own space. */
    walk(d, out) { d = Math.max(0, Math.min(api.walkLength - .001, d)); let i = 0; while (at[i + 1] < d) i++; const t = (d - at[i]) / (at[i + 1] - at[i]), a = path[i], b = path[i + 1]; return out.set(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, -(a[1] + (b[1] - a[1]) * t)); },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size); inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      // which water is being looked at: the river from the north, the garden channels from everywhere else
      const wanted = local.y > 57; river ??= wanted; sheen = river === wanted ? Math.min(1, sheen + step * 3) : Math.max(0, sheen - step * 3); if (!sheen) river = wanted;
      const clear = sheen * (T.small ? 1 - THREE.MathUtils.smoothstep(local.z, 60, 140) : 1); U.uPl.value = river ? 0 : meta.plane; onRiver.value = river ? clear : 0; onPool.value = river ? 0 : clear;
      cone.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(root.matrixWorld));
      for (const o of chunks) { const { c, g, lite, s } = o.userData, d = Math.hypot(local.x - c.mid[0], local.y - c.mid[1], local.z - c.mid[2]) - c.r; ball.center.set(c.mid[0], c.mid[1], s > 0 ? c.mid[2] : 2 * U.uPl.value - c.mid[2]); ball.radius = c.r + 2; let v = cone.intersectsSphere(ball);
        if (v && local.z < 17 && (c.name === 'court' ? local.y > 57 || (local.y > -350 && dir.y > .5) : c.name === 'gate' && local.y > 57)) v = false; // hidden behind the terrace or the gate
        if (s > 0) o.geometry = d > (T.small ? 60 : 500) ? lite : g; else v &&= clear > 0 && (river ? c.name !== 'gate' && c.name !== 'court' : c.name === 'tomb' || c.name === 'minarets' || c.name === 'gate'); o.visible = v; }
      for (const s of S) if (s.mm) s.mm.visible = clear > 0;
      if (first) { for (const q of S) pick(cam, q); first = false; last.copy(local); ld.copy(dir); } else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; } else if (local.distanceToSquared(last) > 40 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(live), light, near, nearsky, shade, mat, ground, ripple, cloud, dark, U.uGlow.value]) x.dispose(); } };
  return api;
}
