// Sydney: the Opera House, the Harbour Bridge, Circular Quay, The Rocks and the city round them, for any Three.js scene.
//   const w = await createSydney(renderer, { base: '/cities/sydney/' }); scene.add(w.group);
//   each frame: w.update(camera, seconds);
// The group is Y-up and in metres. Origin: the middle of the Opera House, at harbour level. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import * as SHORE from './shore.js';
import { take as fetch } from '../early';
import { squash, family } from '../squash.js';

export const TIERS = { // mp: the most pixels to draw, in millions, whatever the screen
  low:    { name: 'low',    dpr: 1.25, mp: .62, trees: 3600,  far: 2400,  shore: 0,   leafy: false, aniso: 2, lod: 1.25, reach: 60,  small: true },
  medium: { name: 'medium', dpr: 1.75, mp: 1.1, trees: 6000,  far: 4600,  shore: 1, leafy: true,  aniso: 4, lod: 1.0,  reach: 110, small: true },
  high:   { name: 'high',   dpr: 1.5,   mp: 2.4, trees: 12000, far: 13000, shore: 2, leafy: true,  aniso: 8, lod: .6,   reach: 400, small: false },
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

export async function createSydney(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, small = T.small, gl = renderer.getContext(), fam = compressed ? family(gl) : null;
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = gl.getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  let stage = 'first/', got = 0, gpu = 0; const get = async n => { const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.blob(); onProgress(Math.min(1, ++got / 18)); return new Response(b); }; // eighteen files in the first pack
  const setup = (t, { repeat = false, across = false, mip = true, aniso = 16, near = false } = {}) => { t.wrapS = repeat || across ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const files = {}, file = n => files[stage + n] ??= get(stage + n + '.webp').then(r => r.blob()); // each file is fetched once, however often it is used
  const bmp = async (n, w, h, flip = true) => createImageBitmap(await file(n), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, o.w, o.h, !o.asis), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; if (o.one) { t.format = THREE.RedFormat; } gpu += b.width * b.height * (o.one ? 1 : 4) * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // Pictures are packed on the graphics chip as they arrive, one after the other so that memory never piles up.
  let line = Promise.resolve(); const packed = async (n, o = {}, set = {}) => { const b = await bmp(n, o.w, o.h, false); return line = line.then(async () => { await breathe(); const q = await squash(renderer, b, fam, o); gpu += q.bytes; return setup(q.texture, { mip: o.mip !== false, ...set }); }); };
  // Chips that read no packed format get plain pixels, at the phone's sizes.
  const plain = async (n, { kind = 'rgb', cols = 1, rows = 1, layers = 1, stack = false, mip = true } = {}, set = {}) => { const b = await bmp(n, 0, 0, false), c = document.createElement('canvas'), w = b.width / cols, h = b.height / rows / (stack ? 4 : 1); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(w * h * 4 * layers); x.setTransform(1, 0, 0, -1, 0, h);
    for (let i = 0; i < layers; i++) for (let k = 0; k < (stack ? 4 : 1); k++) { x.clearRect(0, 0, w, h); x.drawImage(b, i % cols * w, ((i / cols | 0) + k) * h, w, h, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, o = i * w * h * 4; if (!stack) a.set(d, o); else for (let j = 0; j < w * h; j++) a[o + j * 4 + (k + 3) % 4] = d[j * 4]; }
    const t = layers > 1 ? new THREE.DataArrayTexture(a, w, h, layers) : new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.format = THREE.RGBAFormat; t.generateMipmaps = mip; gpu += a.length * (mip ? 1.333 : 1); b.close(); return setup(t, { mip, ...set }); };
  const tex = (n, o, set) => fam ? packed(n, o, set) : plain(n, o, set);
  const meta = await get('meta.json').then(r => r.json()), LAYERS = 25;
  // The opening view comes first, with the biggest pictures at half their size. `refine` brings them full size.
  const PICS = { col: () => tex('col', { cols: 8, rows: 4, layers: LAYERS }, { repeat: true }), rel: () => tex('rel', { kind: 'rgba', cols: 8, layers: 8, stack: true }, { repeat: true }), far: () => tex('far'), plants: () => tex('plants', { kind: 'rgba' }, { aniso: 2 }) }, live = {};
  const keepPic = n => PICS[n]().then(t => (live[n] = t));
  const [blob, col, rel, light, light2, shadow, ao, mat, far, ripple, cloud, skylo, mid, road2, green2, sun2, plants] = await Promise.all([get('first/scene.pack').then(gunzip), keepPic('col'), keepPic('rel'), ...(fam ? ['rg', 'ba'].map(kind => packed('light', { kind, stack: true, mip: false })) : [plain('light', { stack: true, mip: false }), null]), pic('shadow', { mip: false, one: true, ...(small ? { w: 1536, h: 1536 } : {}) }), pic('ao', { mip: false, w: 256, h: 256 }), tex('mat'), keepPic('far'), pic('ripple', { repeat: true, ...(small ? { w: 256, h: 256 } : {}) }), tex('cloud', { kind: 'r', mip: false }, { across: true }), pic('skylo', { mip: false, across: true }), tex('mid'), tex('road2', { kind: 'r' }), tex('green2', { kind: 'r' }), tex('sun2', { kind: 'r', mip: false }), keepPic('plants')]);
  signal?.throwIfAborted();
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n), sunv = new THREE.Vector3(...(a => [Math.sin(a[0]) * Math.cos(a[1]), Math.cos(a[0]) * Math.cos(a[1]), Math.sin(a[1])])([311, 44.4].map(x => x * Math.PI / 180)));
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const DAY = [new THREE.Vector3(1.46, 1.32, 1.12), new THREE.Vector3(.300, .395, .540)], NITE = [new THREE.Vector3(.020, .026, .040), new THREE.Vector3(.030, .034, .050)];
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: sunv }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: DAY[0].clone() }, uKL: { value: DAY[1].clone() }, uGlow: { value: dark }, uShadow: { value: shadow }, uAo: { value: ao }, uSkyB: { value: skylo }, uRV: { value: new THREE.Matrix4() }, uRI: { value: new THREE.Matrix4() } };
  const defines = { GLASS_: 0, PREC_: 1, RIBB_: 2, GRAN_: 8, SAND_: 9, TARM_: 10, GRAS_: 11, ROOF_: 12, CORR_: 13, FLAT_: 14, BLUE_: 15, CONC_: 16, GRNW_: 17, BRON_: 18, STEE_: 19, PYL_: 20, DECK_: 24, CLIF_: 21, TGL_: 22, TMT_: 23, TILE_: 25, SIDE_: 26, GLSW_: 27, DARK_: 28 };
  const group = new THREE.Group(); group.name = 'Sydney'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mtl = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o, defines: { ...defines, ...(o.defines || {}) } });
  // The reflection is the same geometry drawn once more, upside down. No second render target, no extra memory.
  const both = (make, ord) => [1, -1].map(s => { const m = make(s); if (s < 0) m.defines = { ...m.defines, MIR: 1 }; m.uniforms.uFlip = { value: s }; if (s < 0 && m.side === THREE.FrontSide) m.side = THREE.BackSide; m.userData.order = s < 0 ? ord - 20 : ord; return m; });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const keep = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, solid = { blending: THREE.NoBlending }; // soft edges must not make the canvas itself see-through
  const wu = { uCol: { value: col }, uRel: { value: rel }, uLight: { value: light }, uLight2: { value: light2 ?? light }, uPal: { value: [[1, 1, 1], [1.22, 1.20, 1.14], [1.12, 1.06, .96], [1.30, 1.28, 1.24], [1.12, 1.02, .90], [.62, .66, .70], [.82, .98, .96], [.86, .92, 1.06], [.70, .66, .62], [1.5, 1.1, .6]].map(a => new THREE.Vector3(...a)) }, uSz: { value: meta.size.map(a => new THREE.Vector2(...a)) } };
  // Corners and triangles travel as differences from the one before, byte by byte, which packs to about half the size. Put them back together here.
  const rows = (at, n, w) => { const a = new Uint8Array(blob.buffer, blob.byteOffset + at, n * w * 2), o = new Int16Array(n * w); for (let k = 0; k < w; k++) { let v = 0, p = k * n; for (let i = 0, j = k; i < n; i++, j += w) { v = (v + (a[p + i] | a[p + i + n * w] << 8)) << 16 >> 16; o[j] = v; } } return o; }, corners = c => rows(c.v, c.n, 10);
  const triangles = c => { const n = c.k, a = new Uint8Array(blob.buffer, blob.byteOffset + c.i, n * 4), o = c.big ? new Uint32Array(n) : new Uint16Array(n); let v = 0; for (let i = 0; i < n; i++) { const z = (a[i] | a[n + i] << 8 | a[2 * n + i] << 16 | a[3 * n + i] << 24) >>> 0; v += z & 1 ? -((z + 1) / 2) : z / 2; o[i] = v; } return o; };
  // Four programs for everything built: city and landmarks, upright and mirrored. Where a piece sits and how big it is comes from its own matrix, so nothing has to be set again between pieces.
  const kinds = [0, 1, 2].map(k => both(() => mtl(G.wallV, G.wallF, { ...wu }, { side: k ? THREE.DoubleSide : THREE.FrontSide, ...solid, defines: k === 1 ? { HERO: 1, ...(fam ? {} : { PLAIN: 1 }) } : { CITY: 1 } }), 0)), chunks = []; // 0 city, 1 landmarks, 2 sea walls, which are seen from both sides
  const place = (o, mid, s) => { o.position.set(...mid); o.scale.setScalar(s / 32767); o.updateMatrix(); };
  for (const [list, hero] of [[meta.hero, true], [meta.city, false]]) for (const c of list) {
    const b = new THREE.InterleavedBuffer(corners(c), 10), at = { position: new THREE.InterleavedBufferAttribute(b, 3, 0), aA: new THREE.InterleavedBufferAttribute(b, 1, 3), aU: new THREE.InterleavedBufferAttribute(b, 4, 4), aN: new THREE.InterleavedBufferAttribute(b, 2, 8) }, ix = new THREE.BufferAttribute(triangles(c), 1), k = 32767 / c.s;
    const part = (n, mirror) => { const g = new THREE.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(ix); if (n < c.k) g.setDrawRange(0, n); g.boundingSphere = mirror ? new THREE.Sphere(new THREE.Vector3(0, 0, -2 * c.mid[2] * k), c.r * k * 1.15) : new THREE.Sphere(new THREE.Vector3(), c.r * k); return g; }, full = part(c.k), lite = part(c.lite);
    for (const i of c.mirror && (hero || T.name === 'high' || (T.name === 'medium' && c.name === 'towers')) ? [0, 1] : [0]) { const o = put(i ? part(T.name === 'high' ? c.lite : c.core, true) : full, kinds[hero ? 1 : c.name === 'quays' ? 2 : 0][i], i ? (hero ? -20 : -19) : (hero ? 0 : 1), (i ? 'mirror ' : '') + c.name); place(o, c.mid, c.s); o.frustumCulled = true; o.userData = { c, full, lite, mirror: i, hero }; chunks.push(o); }
  }
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.instanceCount = n; return q; };
  { // rails, flagpoles, masts, lamp posts
    const w = view(Float32Array, meta.wires.o, meta.wires.n * 9), n = meta.wires.n, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); B.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(meta.wires.col[w[i * 9 + 8]], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
    both(() => mtl(G.wireV, G.wireF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0).forEach((m, i) => { let q = g; if (i) { q = g.clone(); q.instanceCount = meta.wires.eye; } put(q, m, i ? 40 : 60, i ? 'ribbons mirror' : 'ribbons'); }); }
  { const m = mtl(G.landV, G.landF, { uMat: { value: mat }, uFar: { value: far }, uMid: { value: mid }, uRoad2: { value: road2 }, uGreen2: { value: green2 }, uSun2: { value: sun2 }, uCol: wu.uCol }, { side: THREE.DoubleSide, ...solid }); for (const c of meta.land) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(rows(c.v, c.n, 3), 3)); g.setIndex(new THREE.BufferAttribute(triangles(c), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), c.r * 32767 / c.s); const o = put(g, m, 10, 'land'); place(o, c.mid, c.s); o.frustumCulled = true; } }
  const inv = { value: new THREE.Matrix4() };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mtl(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  { const g = new THREE.BufferGeometry(), r = 14000; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-r, -r, 0, r, -r, 0, r, r, 0, -r, r, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); put(g, mtl(G.waterV, G.waterF, { uRip: { value: ripple } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 50, 'water'); }
  { const n = 18, p = []; for (let i = 0; i < n; i++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) p.push((i + x) / n, y, 0); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); meta.flags.forEach((f, i) => put(g, mtl(G.flagV, G.flagF, { uAt: { value: new THREE.Vector3(f[0], f[1], f[2] + 16.6) }, uKind: { value: i } }, { side: THREE.DoubleSide }), 4, 'flag')); }
  // --- distant buildings and all the trees, streamed: only what this view needs, never more than the budget
  const block = new THREE.BufferGeometry(); { const p = [], n = []; for (const [nx, ny] of [[1, 0], [0, 1]]) { /* the chip turns these two towards you */ const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z]; for (const v of [c(-1, 0), c(1, 0), c(1, 1), c(-1, 0), c(1, 1), c(-1, 1)]) { p.push(...v); n.push(nx, ny, 0); } } // roof: four slopes up to a ridge; on a flat roof the ridge lies level with the eaves
    for (const [nx, ny, vs] of [[0, -1, [[-1, -1, 1], [1, -1, 1], [1, 0, 2], [-1, -1, 1], [1, 0, 2], [-1, 0, 2]]], [0, 1, [[1, 1, 1], [-1, 1, 1], [-1, 0, 2], [1, 1, 1], [-1, 0, 2], [1, 0, 2]]], [1, 0, [[1, -1, 1], [1, 1, 1], [1, 0, 2]]], [-1, 0, [[-1, 1, 1], [-1, -1, 1], [-1, 0, 2]]]]) for (const v of vs) { p.push(...v); n.push(nx, ny, 1); } block.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); block.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); }
  const card = new THREE.BufferGeometry(); card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]);
  // What stands by the water is mirrored whole, all the time. Picking the nearest for each view made reflections come and go.
  const mirrored = [], shore = (lists, src, words, g2) => { // the upside-down copy keeps its own short list, which never changes
    const at = lists.flatMap(l => { let i = 0; return l.split('.').map(s => i += parseInt(s, 36)); }), a = new Int16Array(at.length * words), b = new THREE.InstancedInterleavedBuffer(a, words); g2.setAttribute('iP', new THREE.InterleavedBufferAttribute(b, 4, 0)); if (words > 4) g2.setAttribute('iS', new THREE.InterleavedBufferAttribute(b, 4, 4));
    const fill = () => { let n = 0; for (const i of at) if (src[i * words + 2]) { for (let j = 0; j < words; j++) a[n * words + j] = src[i * words + j]; n++; } g2.instanceCount = n; b.needsUpdate = true; }; fill(); mirrored.push(fill); };
  const S = [], stream = (key, geo, words, cap, v, f, u, opt) => {
    const M = meta[key], src = view(Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (words > 4) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    const m = both(() => mtl(v, f, u, opt), 0); put(g, m[0], 5, key); if (SHORE[key] && T.shore) { const g2 = inst(geo, 0); shore(SHORE[key].slice(0, T.shore), src, words, g2); put(g2, m[1], -10, key + ' mirror'); } S.push({ M, src, buf, g, words, cap: Math.min(cap, M.n), k: key === 'far' ? 1 : .85 }); };
  stream('far', block, 8, T.far, G.farV, G.wallF, wu, { side: THREE.FrontSide, ...solid, defines: { CITY: 1 } });
  stream('trees', card, 4, T.trees, G.treeV, G.treeF, { uPl: { value: plants }, uSize: { value: meta.plants } }, { side: THREE.DoubleSide, ...keep, ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) });
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(), MAXT = 1100, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = new Uint16Array(MAXT); let turn = 0, stale = 0, first = true, reach = T.reach;
  const pick = (cam, s) => { // choosing what to draw: nearest and biggest first, no memory allocated
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let n = 0;
    for (let i = 0; i < M.length && n < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 40) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } const d = Math.max(1, l - q[4]); let j = n - 1; tid[n] = i; dst[n] = d; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = n++; }
    let th = T.lod * .0042 * vf / .47; for (let t = 0; t < 14; t++) { let tot = 0; for (let i = 0; i < n; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k; let j = 0; while (j < 8 && e[j + 1] >= need) j++; const c = e[0] < need ? 0 : j === 8 ? q[1] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(c, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words; for (let i = 0; i < n; i++) { const c = order[i], q = M[tid[c]], m = Math.min(cnt[c], s.cap - o) * w; if (m <= 0) continue; const a = q[0] * w, b = o * w; for (let j = 0; j < m; j++) out[b + j] = s.src[a + j]; o += m / w; }
    s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; s.g.instanceCount = o; };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const loadNight = () => night ??= (async () => { const was = stage; stage = 'full/'; const wait = pic('glow', { mip: false, one: true }); stage = was; const gw = await wait; U.uGlow.value = gw;
    const n = meta.lamps.n, sp = view(Float32Array, meta.lamps.o, n * 8), A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); B.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1.7321, -1, 0, 1.7321, -1, 0, 0, 2, 0]), 3)); const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
    both(() => mtl(G.lampV, G.lampF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), 0).forEach((m, i) => { let h = g; if (i) { h = g.clone(); h.instanceCount = meta.lamps.shore; } const o = put(h, m, i ? 41 : 62, i ? 'lamps mirror' : 'lamps'); o.visible = false; o.updateMatrixWorld(true); extras.push(o); }); renderer.initTexture(gw); })().catch(e => { night = null; throw e; });
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(DAY[0], NITE[0], n); U.uKL.value.lerpVectors(DAY[1], NITE[1], n); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the same pictures at full size, one at a time with a rest between
  const refine = async (quiet = async () => {}) => {
    if (small || !fam) return; // phones and plain chips stay with the half-size ones
    stage = 'full/'; for (const n of Object.keys(PICS)) { await quiet(); const was = live[n], now = await PICS[n](); await quiet(); signal?.throwIfAborted(); root.traverse(o => { for (const v of Object.values(o.material?.uniforms ?? {})) if (v.value === was) v.value = now; }); live[n] = now; was.dispose(); delete files[stage + n]; }
  };
  const api = { group, tier: T, refine, nightFiles: [`${base}full/glow.webp`], prepareNight: () => loadNight(), format: fam === 'etc' ? 'ETC2' : fam === 's3tc' ? 'S3TC' : 'RGBA', meta, get gpuTextureBytes() { return gpu; }, get geometryBytes() { return blob.byteLength; }, eased: 0, 
    /** For a machine that is still slow at its lowest sharpness: draw less, in steps. Returns false when there is nothing left to give. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S) if (s.k < 1) { s.cap = Math.max(20, Math.round(s.cap * .62)); } stale = S.length; return true; }, // fewer trees, never fewer buildings
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    /** The lowest the camera may go here, east and north in metres. */
    lowest(east, north) { return Math.max(2.2, api.floor(east, -north) + 2); },
    /** The lowest a camera may be at this spot (scene x and z): above water, land, roofs, shells, the bridge and the treetops. */
    floor(x, z) { const { o, n, m } = meta.floor, a = blob, u = Math.min(n - 1.001, Math.max(0, x / m + n / 2 - .5)), v = Math.min(n - 1.001, Math.max(0, z / m + n / 2 - .5)), i = u | 0, j = v | 0, p = u - i, q = v - j, h = (r, c) => { const k = a[o + r * n + c] / 255; return k * k * 330; }; return (h(j, i) * (1 - p) + h(j, i + 1) * p) * (1 - q) + (h(j + 1, i) * (1 - p) + h(j + 1, i + 1) * p) * q; },
    /** A spot on the bridge's eastern footway: t along the bridge in metres from the middle, north positive. */
    deck(t, side, out) { const { c, u, x, half } = meta.deck, z = Math.abs(t) <= half ? 58.8 - 2.6 * (t / half) ** 2 : 56.2 - (Math.abs(t) - half) * .024; return out.set(c[0] + side * x[0] + t * u[0], z, -(c[1] + side * x[1] + t * u[1])); },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size); U.uRV.value.multiplyMatrices(cam.matrixWorldInverse, root.matrixWorld); U.uRI.value.copy(rootInv); inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      for (const o of chunks) { const u = o.userData, c = u.c, d = Math.hypot(local.x - c.mid[0], local.y - c.mid[1], local.z - c.mid[2]) - c.r; if (!u.mirror) o.geometry = d > reach * (u.hero ? 2.2 : .8) ? u.lite : u.full; }
      if (first) { for (const q of S) pick(cam, q); first = false; last.copy(local); ld.copy(dir); } else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; } else if (local.distanceToSquared(last) > 60 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(live), light, light2 ?? light, shadow, ao, mat, ripple, cloud, skylo, mid, road2, green2, sun2, dark, U.uGlow.value]) x.dispose(); } };
  return api;
}
