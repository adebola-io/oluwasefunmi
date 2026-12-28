// Christ the Redeemer and the Rio round it, for any Three.js scene.
//   const rio = await createRio(renderer, { base: '/cities/rio/' }); scene.add(rio.group);
//   each frame: rio.update(camera, seconds);
// The group is Y-up and in metres. Origin: the middle of the statue's terrace, at sea level. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import { take as fetch } from '../early';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, near3d: [6, 380, 4.6],   houses: 5200,  trees: 4200,  lamps: 9000,  leafy: false, aniso: 2, lod: 1.3, layer: 256 },
  medium: { name: 'medium', dpr: 1.75, near3d: [12, 440, 5.5],  houses: 13500, trees: 9000,  lamps: 17000, leafy: true,  aniso: 4, lod: 1.0, layer: 256 },
  high:   { name: 'high',   dpr: 1.5,   near3d: [36, 1600, 8.5], houses: 30000, trees: 24000, lamps: 60000, leafy: true,  aniso: 8, lod: .45, layer: 512 },
};
/** Little memory means the lean set; phones that will not say get the middle one. */
export function detectTier(gl) {
  const ext = gl?.getExtension('WEBGL_debug_renderer_info'), chip = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software|basic render/i.test(chip)) return 'low';                       // no graphics chip in use at all
  const m = navigator.deviceMemory, coarse = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4;
  if (typeof m === 'number' && m <= 4) return 'low';
  if (coarse) return typeof m === 'number' && cores <= 6 ? 'low' : 'medium';
  if (/intel/i.test(chip) && !/iris|arc|xe/i.test(chip)) return 'medium';                              // older laptop graphics
  return cores <= 2 ? 'medium' : 'high';
}
// Packed files are plain gzip under a neutral name, so no server or browser unpacks them on the way.
const gunzip = async r => new Uint8Array(await new Response((await r.blob()).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());

/** The direction each corner of a mesh faces, eased between the triangles round it. */
function slopes(p, ix, w, sx = 1, sz = 1) {
  const n = new Float32Array(p.length / w * 3);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * w, b = ix[i + 1] * w, c = ix[i + 2] * w, ux = (p[b] - p[a]) * sx, uy = (p[b + 1] - p[a + 1]) * sx, uz = (p[b + 2] - p[a + 2]) * sz, vx = (p[c] - p[a]) * sx, vy = (p[c + 1] - p[a + 1]) * sx, vz = (p[c + 2] - p[a + 2]) * sz;
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (z < 0) { x = -x; y = -y; z = -z; }
    for (const k of [a, b, c]) { const o = k / w * 3; n[o] += x; n[o + 1] += y; n[o + 2] += z; }
  }
  const out = new Int8Array(n.length); for (let i = 0; i < n.length; i += 3) { const l = 127 / (Math.hypot(n[i], n[i + 1], n[i + 2]) || 1); out[i] = n[i] * l; out[i + 1] = n[i + 1] * l; out[i + 2] = n[i + 2] * l; }
  return new THREE.BufferAttribute(out, 3, true);
}

export async function createRio(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext(), full = T.name === 'high';
  const etc = compressed && !!gl.getExtension('WEBGL_compressed_texture_etc');
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = gl.getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  let stage = 'first/', got = 0; const files = full ? 12 : 11; // in the first pack
  const get = async n => { const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.blob(); onProgress(Math.min(1, ++got / files)); return new Response(b); };
  let gpuBytes = 0;
  const setup = (t, { repeat = false, mip = true, aniso = 16 } = {}) => { t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const bmp = async (n, w, h) => createImageBitmap(await (await get(stage + n + '.webp')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, o.w, o.h), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; gpuBytes += b.width * b.height * 4 * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // Pictures the phone's graphics chip reads as they are: no decoding, an eighth of the memory.
  const etcPic = async (n, o = {}) => {
    const u = await gunzip(await get(stage + n + '.pack')), d = new DataView(u.buffer, u.byteOffset), w = d.getUint32(0, true), h = d.getUint32(4, true), layers = d.getUint32(8, true), lv = d.getUint32(12, true); let p = 16 + lv * 4; const m = [];
    for (let i = 0; i < lv; i++) { const s = d.getUint32(16 + i * 4, true); m.push({ data: u.subarray(p, p + s), width: Math.max(1, w >> i), height: Math.max(1, h >> i) }); p += s; gpuBytes += s; }
    const t = layers > 1 ? new THREE.CompressedArrayTexture(m, w, h, layers, n === 'leaf' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType) : new THREE.CompressedTexture(m, w, h, n === 'plants' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType);
    return setup(t, o);
  };
  const layersFromStrip = async (name = 'layers', s = T.layer, repeat = true, cut = false) => {
    const b = await createImageBitmap(await (await get(stage + name + '.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), z = cut ? b.width : b.height, n = cut ? b.height / z / 2 : b.width / z, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(s * s * 4 * n);
    const read = i => { x.setTransform(1, 0, 0, -1, 0, s); x.drawImage(b, cut ? 0 : i * z, cut ? i * z : 0, z, z, 0, 0, s, s); return x.getImageData(0, 0, s, s).data; };
    for (let i = 0; i < n; i++) { a.set(read(i), i * s * s * 4); if (cut) { const q = read(i + n); for (let k = 0; k < s * s; k++) a[(i * s * s + k) * 4 + 3] = q[k * 4]; } }
    const t = new THREE.DataArrayTexture(a, s, s, n); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpuBytes += a.length * 1.333; return setup(t, { repeat });
  };
  const small = (w, h = w) => full || stage === 'first/' ? {} : { w, h };       // only used by a phone that cannot read ETC2
  const some = (n, o) => etc ? etcPic(n, o) : pic(n, o);
  // The opening view comes first: the whole city, with pictures at half their size. `refine` brings them full size.
  const PICS = { mount: () => some('mount', small(1024)), city: () => some('city', small(2048)), layers: () => etc ? etcPic('layers', { repeat: true }) : layersFromStrip(), plants: () => some('plants', { aniso: 2, ...small(1536) }), statue: () => some('statue', small(1024)) }, live = {};
  const keepPic = n => PICS[n]().then(t => (live[n] = t));
  const [meta, blob, big, far, ripple, cloud, arch, mount, city, layers, plants, statue] = await Promise.all([
    get('meta.json').then(r => r.json()), get('first/scene.pack').then(gunzip), full ? get('first/more.pack').then(gunzip) : null, some('far'),
    pic('ripple', { repeat: true }), pic('cloud', { mip: false, repeat: true }), some('arch', { mip: false }), ...Object.keys(PICS).map(keepPic)]);
  signal?.throwIfAborted();
  arch.minFilter = THREE.LinearFilter; // neighbours in the light map have nothing to do with each other
  const at = (B, C, o, n) => new C(B.buffer, B.byteOffset + o, n), view = (C, o, n) => at(blob, C, o, n);
  const az = 36 * Math.PI / 180, el = 34 * Math.PI / 180, SUN = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)), MOON = new THREE.Vector3(.46, .42, .60).normalize();
  const SL = [new THREE.Vector3(1.24, 1.13, .97), new THREE.Vector3(.050, .064, .098)], KL = [new THREE.Vector3(.37, .43, .51), new THREE.Vector3(.026, .033, .052)];
  // One-pixel black stand-ins until night is asked for, so daytime downloads and stores nothing extra.
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: SUN.clone() }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: SL[0].clone() }, uKL: { value: KL[0].clone() }, uGlow: { value: dark }, uCloud: { value: ripple } };
  const uLightN = { value: dark }, uNight = { value: dark }, uLay = { value: layers }, col = a => new THREE.Vector3(...a), uMean = { value: meta.mean.map(col) };
  const uTone = { value: [[.29, .258, .215], [.105, .110, .114], [.36, .333, .285], [.43, .40, .335], [.021, .023, .022], [.25, .22, .19], [.5, .5, .44], [.1, .08, .05], [.25, .26, .27], [.025, .135, .095], [.045, .060, .060], [.62, .62, .59], [.21, .20, .18], [.020, .020, .021], [.135, .150, .060]].map(col) };
  const group = new THREE.Group(); group.name = 'Rio'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mat = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const geoBytes = () => { let b = 0; const s = new Set(); root.traverse(o => { if (!o.geometry) return; const g = o.geometry; for (const a of [g.index, ...Object.values(g.attributes)]) { const d = a && (a.isInterleavedBufferAttribute ? a.data : a); if (d && !s.has(d)) { s.add(d); b += d.array.byteLength; } } }); return b; };
  const inter = (B, o, n, stride) => (C, sz, off, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(at(B, C, o, n * stride / C.BYTES_PER_ELEMENT), stride / C.BYTES_PER_ELEMENT), sz, off / C.BYTES_PER_ELEMENT, norm);

  // --- terraces and statue: 16 bytes a corner
  { const c = meta.arch, A = inter(blob, c.v, c.n, 16), g = new THREE.BufferGeometry(); g.setAttribute('position', A(Int16Array, 3, 0, true)); g.setAttribute('aM', A(Uint8Array, 2, 6, true)); g.setAttribute('lit', A(Uint16Array, 2, 8, true)); g.setAttribute('uvs', A(Int16Array, 2, 12, false)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, c.i, c.k), 1)); g.boundingSphere = new THREE.Sphere(col(c.mid), c.s * 1.5);
    put(g, mat(G.archV, G.archF, { uLight: { value: arch }, uLightN, uLay, uMean, uTone, uMid: { value: col(c.mid) }, uSc: { value: c.s } }), 0, 'terraces').frustumCulled = true; }
  const lady = (c, B) => { const A = inter(B, c.v, c.n, 16), g = new THREE.BufferGeometry(); g.setAttribute('position', A(Int16Array, 3, 0, true)); g.setAttribute('uv', A(Uint16Array, 2, 8, true)); g.setAttribute('normal', A(Int8Array, 3, 12, true)); g.setIndex(new THREE.BufferAttribute(at(B, c.big ? Uint32Array : Uint16Array, c.i, c.k), 1)); g.boundingSphere = new THREE.Sphere(col(c.mid), c.s * 1.5); const m = put(g, mat(G.statV, G.statF, { uDay: { value: statue }, uNight, uLay, uMean, uMid: { value: col(c.mid) }, uSc: { value: c.s } }, { side: THREE.DoubleSide }), 1, 'statue'); m.frustumCulled = true; return m; };
  const statLo = lady(meta.stat_lo, blob), statHi = full ? lady(meta.stat_hi, big) : null;
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.instanceCount = n; return q; };
  const quad = (a, b, c, d) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([a, b, 0, c, b, 0, c, d, 0, a, d, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); return q; };
  const cover = { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // soft edges must not make the canvas itself see-through
  { const g = inst(quad(-1, 0, 1, 1), meta.bal.n), b = new THREE.InstancedInterleavedBuffer(view(Float32Array, meta.bal.o, meta.bal.n * 8), 8); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(b, 4, 4)); put(g, mat(G.balV, G.balF, { uLay, uMean }, cover), 2, 'balusters'); }
  { const n = meta.wires.n, w = view(Float32Array, meta.wires.o, n * 9), A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); B.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(meta.sw[w[i * 9 + 8]], i * 4); }
    const g = inst(quad(-1, 0, 1, 1), n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true)); put(g, mat(G.wireV, G.wireF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 60, 'posts'); }
  // --- ground: one mesh cut into thirteen wedges, so that what is behind you costs nothing
  { const c = full ? meta.land_full : meta.land_lite, B = full ? big : blob, p = new THREE.BufferAttribute(at(B, Float32Array, c.v, c.n * 3), 3), ix = new THREE.BufferAttribute(at(B, c.big ? Uint32Array : Uint16Array, c.i, c.k), 1), m = mat(G.landV, G.landF, { uA: { value: mount }, uB: { value: city }, uF: { value: far }, uLay, uMean }, { side: THREE.DoubleSide, defines: full ? { RICH: 1 } : {} });
    const slope = full && slopes(p.array, ix.array, 3); // which way the ground faces, eased across its corners
    for (const [i, q] of c.g.entries()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', p); if (full) g.setAttribute('normal', slope); g.setIndex(ix); g.setDrawRange(q[0], q[1]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(q[2], q[3], q[4]), q[5]); put(g, m, 10, 'land ' + i).frustumCulled = i > 0; } }
  const inv = { value: new THREE.Matrix4() };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mat(G.skyV, G.skyF, { uSky: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  // --- the city and the forest, streamed: only what this view needs, never more than the budget
  const two = !full, S = [], uNearK = { value: 0 };
  const stream = (key, B, geo, cap, v, f, u, opt = {}) => { const M = meta[key], words = 8, src = at(B, Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    const mesh = put(g, mat(v, f, u, opt), 5, key); S.push({ M, src, buf, g, words, cap: Math.min(cap, M.n), k: key.startsWith('trees') ? .8 : 1 }); return mesh; };
  { const p = [], n = [], q = (a, b, c, d, m) => { for (const v of [a, b, c, a, c, d]) { p.push(...v); n.push(...m); } }; q([1, 1, 0], [-1, 1, 0], [-1, 1, 1], [1, 1, 1], [0, 1, 0]); q([1, -1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1], [1, 0, 0]); if (!two) { q([-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1], [0, -1, 0]); q([-1, 1, 0], [-1, -1, 0], [-1, -1, 1], [-1, 1, 1], [-1, 0, 0]); } q([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); const o = { side: THREE.DoubleSide, ...(two ? { defines: { TWO: 1 } } : {}) };
    stream('houses', blob, g, T.houses, G.houseV, G.houseF, {}, o); if (full) stream('houses2', big, g, 62000, G.houseV, G.houseF, {}, o); }
  const card = new THREE.BufferGeometry(); if (two) { card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); card.setIndex([0, 1, 2, 0, 2, 3]); } else { const k = .56, p = [[-k, -1], [k, -1], [1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k]]; card.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flatMap(q => [...q, 0])), 3)); card.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); }
  { const u = { uPl: { value: plants }, uSize: { value: meta.plants }, uNearK }, o = { ...cover, ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) }; stream('trees', blob, card, T.trees, G.treeV, G.treeF, u, o); if (full) stream('trees2', big, card, 16000, G.treeV, G.treeF, { ...u, uNearK: { value: 0 } }, o); }
  // --- the plants beside you, in real 3D. Their files come after the page is up; until then the pictures stand in.
  const [NC, NQ, NK] = T.near3d, ts = view(Int16Array, meta.trees.o, meta.trees.n * 8), nId = new Uint32Array(NC + 1), nR = new Float32Array(NC + 1), nAt = new THREE.Vector3(1e9, 0, 0), kin = []; let ncap = NC, nGoal = 0, leafTex = null;
  const loadNear = async () => { const [j, u, tex] = await Promise.all([get('full/plants3d.json').then(r => r.json()), get('full/plants3d.pack').then(gunzip), etc ? etcPic('leaf') : layersFromStrip('leaf', 256, false, true)]); leafTex = tex;
    j.sp.forEach((q, i) => { const n = Math.min(q.cards, q.quad ? NQ * 6 : q.cards), skip = NQ < 700 ? Math.floor((q.bark - q.trunk) / 4) * 3 : 0, ib = new THREE.InterleavedBuffer(new Int16Array(u.buffer, q.v, q.nv * 6), 6), lb = new Uint8Array(q.nv * 4); for (let k = 0; k < q.nv; k++) lb.set(u.subarray(q.v + k * 12 + 8, q.v + k * 12 + 12), k * 4);
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aL', new THREE.BufferAttribute(lb, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, q.i, q.bark + q.cards).slice(skip, q.bark + n), 1)); const at = new THREE.InstancedInterleavedBuffer(new Int16Array(NC * 8), 8); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(at, 4, 0)); g.setAttribute('iS', new THREE.InterleavedBufferAttribute(at, 4, 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
      const m = put(g, mat(G.nearV, G.nearF, { uLeaf: { value: tex }, uLay, uMean, uNearK, uSp: { value: i }, uW: { value: q.w }, uCrown: { value: q.quad ? (1600 / NQ) ** .4 : 1 }, uLm: { value: new THREE.Vector3(...q.k).multiplyScalar(1.18) } }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 4, 'near plant ' + i); m.visible = false; m.updateMatrixWorld(true); kin.push({ g, m, at }); });
    renderer.initTexture(tex); nAt.set(1e9, 0, 0); };
  const beside = () => { // the closest plants for their size; if there are more than the cap, the switch-over distance shrinks instead
    nAt.copy(local); const M = meta.trees.t; let n = 0; for (let i = 0; i < M.length; i++) { const q = M[i]; if (Math.hypot(q[2] - local.x, q[3] - local.y) > q[4] + NK * 14) continue;
      for (let j = q[0], e = q[0] + q[1]; j < e; j++) { const o = j * 8, h = ts[o + 3] * .01, dx = ts[o] / 24 - local.x, dy = ts[o + 1] / 24 - local.y, dz = ts[o + 2] * .025 + h * .5 - local.z, r = Math.sqrt(dx * dx + dy * dy + dz * dz) / h; if (r > NK * 1.08 || (n > ncap && r >= nR[ncap])) continue; let k = Math.min(n, ncap); while (k > 0 && nR[k - 1] > r) { nR[k] = nR[k - 1]; nId[k] = nId[k - 1]; k--; } nR[k] = r; nId[k] = j; if (n <= ncap) n++; } }
    nGoal = n > ncap ? Math.min(NK, nR[ncap] * .96) : NK; const c = Math.min(n, ncap); for (const q of kin) q.g.instanceCount = 0;
    for (let i = 0; i < c; i++) { const o = nId[i] * 8, q = kin[Math.min(5, (ts[o + 4] & 65535) >> 12)], a = q.at.array, k = q.g.instanceCount++ * 8; for (let e = 0; e < 8; e++) a[k + e] = ts[o + e]; }
    for (const q of kin) { q.m.visible = q.g.instanceCount > 0; q.at.needsUpdate = true; } };
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(); let lastT = -1;
  // Choosing what to draw. One stream per frame, no memory allocated, so turning the camera never causes a hitch.
  const MAXT = 900, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = Array.from({ length: MAXT }, (_, i) => i); let turn = 0, stale = 0;
  const pick = (cam, s) => {
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let k = 0;
    for (let i = 0; i < M.length && k < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z - q[6], d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 40) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } tid[k] = i; dst[k++] = Math.max(1, l - q[4]); }
    for (let i = 0; i < k; i++) order[i] = i; for (let i = 1; i < k; i++) { const o = order[i], d = dst[o]; let j = i - 1; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    let th = T.lod * .0052 * vf / .47, tot = 0;
    for (let tries = 0; tries < 14; tries++) { tot = 0; for (let i = 0; i < k; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k * (dst[i] > 900 ? 1.35 : 1); let j = 0; while (j < 8 && e[j + 1] >= need) j++; const n = e[0] < need ? 0 : j === 8 ? q[1] : s.tri ? q[6][j] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(n, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words, src = s.src; for (let i = 0; i < k; i++) { const c = order[i], q = M[tid[c]], n = Math.min(cnt[c], s.cap - o) * w; if (n <= 0) continue;  const a = q[0] * w, b = o * w; for (let j = 0; j < n; j++) out[b + j] = src[a + j]; o += n / w; }
    s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; if (s.tri) s.g.setDrawRange(0, o); else s.g.instanceCount = o;
  };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const loadNight = () => night ??= (async () => {
    const was = stage; stage = 'full/'; const wait = Promise.all([get('full/night.pack').then(gunzip), some('archn', { mip: false, ...small(1024) }), some('statuen', small(1024)), some('glow')]); stage = was; const [u, an, sn, gw] = await wait;
    const n = Math.min(T.lamps, meta.lamps), g = inst(quad(-1, -1, 1, 1), n); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Int16Array(u.buffer, u.byteOffset, n * 4), 4));
    extras.push(put(g, mat(G.lampV, G.lampF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), 62, 'lamps'));
    an.minFilter = THREE.LinearFilter; an.needsUpdate = true; for (const e of extras) { e.visible = false; e.updateMatrixWorld(true); } U.uGlow.value = gw; uLightN.value = an; uNight.value = sn; for (const t of [an, sn, gw]) renderer.initTexture(t);
  })().catch(e => { night = null; throw e; });
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(SL[0], SL[1], n); U.uKL.value.lerpVectors(KL[0], KL[1], n); U.uSun.value.copy(n < .5 ? SUN : MOON); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the same pictures at full size, one at a time with a rest between, then plants in 3D
  const refine = async (quiet = async () => {}) => {
    stage = 'full/'; for (const n of Object.keys(PICS)) { const was = live[n], now = await PICS[n](); await quiet(); signal?.throwIfAborted(); renderer.initTexture(now); await new Promise(r => setTimeout(r, 60)); await quiet(); for (const o of root.children) for (const v of Object.values(o.material.uniforms)) if (v.value === was) v.value = now; live[n] = now; was.dispose(); }
    await quiet(); await loadNear();
  };
  const hm = view(Int16Array, meta.hm.o, meta.hm.n ** 2), dk = view(Int16Array, meta.dk.o, meta.dk.n ** 2);
  const api = {
    group, tier: T, etc, meta, refine, nightFiles: [`${base}full/night.pack`, ...['archn', 'statuen', 'glow'].map(n => `${base}full/${n}.${etc ? 'pack' : 'webp'}`)], prepareNight: () => loadNight(), streams: S, get gpuTextureBytes() { return gpuBytes; }, get geometryBytes() { return geoBytes(); },
    /** For a machine that is still slow at its lowest sharpness: draw a third less, up to four times. Returns false when there is nothing left to give. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S) if (s.k < 1) s.cap = Math.max(20, Math.round(s.cap * .66)); ncap = Math.round(ncap * .5); nAt.set(1e9, 0, 0); stale = S.length; return true; }, eased: 0,
    /** Day or night. The first call for night downloads its pictures, then the light changes over two seconds. */
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    /** Height above the sea of the floor or ground at a spot, east and north in metres. Known out to 640 m from the statue. */
    height(x, y) { const h = meta.hm, u = (x - h.x) / h.s, v = (y - h.x) / h.s; if (u < 0 || v < 0 || u > h.n - 1.01 || v > h.n - 1.01) return 0; const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, q = (a, b) => hm[b * h.n + a] / 40; let z = (q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g; const d = meta.dk, a = Math.round((x - d.x) / d.s), b = Math.round((y - d.y) / d.s); if (a >= 0 && b >= 0 && a < d.n && b < d.n) z = Math.max(z, dk[b * d.n + a] / 40); return z; },
    /** The lowest the camera may go here: a head above the floor. Says nothing beyond the heights it knows. */
    lowest(east, north) { const { x, s, n } = meta.hm, k = x + (n - 2) * s; return Math.min(east, north) > x && Math.max(east, north) < k ? api.height(east, north) + 1.5 : undefined; },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size);
      inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      if (statHi) { const n = Math.hypot(local.x, local.y, local.z - 722) < 320; statHi.visible = n; statLo.visible = !n; }
      if (kin.length) { if (nAt.distanceToSquared(local) > 1.5) beside(); uNearK.value += (nGoal - uNearK.value) * Math.min(1, uNearK.value ? step * 3 + .02 : 1); }
      if (last.distanceToSquared(local) > Math.max(1, (local.z - 690) * .02) ** 2 || ld.distanceToSquared(dir) > 4e-4 || lastT !== cam.aspect) { last.copy(local); ld.copy(dir); lastT = cam.aspect; stale = S.length; }
      if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; }
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); for (const t of [...Object.values(live), far, ripple, cloud, arch, U.uGlow.value, uLightN.value, uNight.value, leafTex]) t?.dispose?.(); },
  };
  return api;
}
