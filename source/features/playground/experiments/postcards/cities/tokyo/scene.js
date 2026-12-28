// Senso-ji and Asakusa, for any Three.js scene.
//   const senso = await createSenso(renderer, { base: '/cities/tokyo/' }); scene.add(senso.group);
//   each frame: senso.update(camera, seconds);
// The group is Y-up and in metres. Origin: the main hall, at the level of the temple yard. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import { take as fetch } from '../early';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, near3d: [5, 230, 4.2],  build: 16000, houses: 1500, trees: 1500, leafy: false, relief: false, aniso: 2, lod: 1.35, layer: 256, full: 26, budget: 40000 },
  medium: { name: 'medium', dpr: 1.75, near3d: [10, 330, 5.5], build: 30000, houses: 2300, trees: 3200, leafy: true,  relief: true,  aniso: 4, lod: 1.0,  layer: 256, full: 52, budget: 78000 },
  high:   { name: 'high',   dpr: 1.5,   near3d: [36, 800, 8.5], build: 95000, houses: 16000, trees: 3200, leafy: true, relief: true,  aniso: 8, lod: .5,   layer: 512, full: 230, budget: 1e9 },
};
/** Same idea as Window Seat: little memory means the lean set; phones that will not say get the middle one. */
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
// Hands the page back to the browser between heavy steps, so a tilting card or a drawing ring never stutters while the city loads.
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

export async function createSenso(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, record = false, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext();
  const etc = compressed && !!gl.getExtension('WEBGL_compressed_texture_etc');
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = gl.getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  let stage = 'first/', got = 0; const get = async (n) => { // ten files in the first pack
    const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.blob(); onProgress(Math.min(1, ++got / 10)); return new Response(b); };
  let gpuBytes = 0;
  const setup = (t, { repeat = false, mip = true, aniso = 16 } = {}) => { t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const bmp = async (n, w, h) => createImageBitmap(await (await get(stage + n + '.webp')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, o.w, o.h), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; gpuBytes += b.width * b.height * 4 * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // Pictures the phone's graphics chip reads as they are: no decoding, an eighth of the memory.
  const etcPic = async (n, o = {}) => {
    const u = await gunzip(await get(stage + n + '.pack')), d = new DataView(u.buffer, u.byteOffset), w = d.getUint32(0, true), h = d.getUint32(4, true), layers = d.getUint32(8, true), lv = d.getUint32(12, true); let p = 16 + lv * 4; const m = [];
    for (let i = 0; i < lv; i++) { const s = d.getUint32(16 + i * 4, true); m.push({ data: u.subarray(p, p + s), width: Math.max(1, w >> i), height: Math.max(1, h >> i) }); p += s; gpuBytes += s; }
    const t = layers > 1 ? new THREE.CompressedArrayTexture(m, w, h, layers, n === 'leaf' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType) : new THREE.CompressedTexture(m, w, h, n === 'plants' || n === 'mat1' || n === 'mat2' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType);
    return setup(t, o);
  };
  const layersFromStrip = async (name = 'layers', s = stage === 'first/' ? Math.min(256, T.layer) : T.layer, repeat = true, cut = false, cols = 1, count = 0) => {
    const b = await createImageBitmap(await (await get(stage + name + '.webp')).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), z = b.width / cols, n = count || b.height / z / (cut ? 2 : 1), c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(s * s * 4 * n);
    const read = i => { x.setTransform(1, 0, 0, -1, 0, s); x.drawImage(b, i % cols * z + 1.5, Math.floor(i / cols) * z + 1.5, z - 3, z - 3, 0, 0, s, s); return x.getImageData(0, 0, s, s).data; };
    for (let i = 0; i < n; i++) { a.set(read(i), i * s * s * 4); if (cut) { const q = read(i + n); for (let k = 0; k < s * s; k++) a[(i * s * s + k) * 4 + 3] = q[k * 4]; } if (i % 6 === 5) await breathe(); }
    const t = new THREE.DataArrayTexture(a, s, s, n); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpuBytes += a.length * 1.333; return setup(t, { repeat });
  };
  const small = (w, h) => stage === 'first/' ? {} : T.name === 'high' ? {} : { w, h };       // only used by a phone that cannot read ETC2
  const some = (n, o) => etc ? etcPic(n, o) : pic(n, o);
  // The opening view comes first, with pictures at half their size. `refine` brings the rest of the city and the full pictures.
  const PICS = { light: () => some('light', { ...small(4096, 1024) }).then(t => { t.minFilter = THREE.LinearFilter; return t; }), layers: () => etc && !(T.name === 'high' && stage !== 'first/') ? etcPic('layers', { repeat: true }) : layersFromStrip('layers', undefined, true, false, 8, 47), plants: () => some('plants', { aniso: 2, ...small(1536, 1536) }), mat1: () => some('mat1', { aniso: 4, ...small(1024, 1024) }), mat2: () => some('mat2', { aniso: 4, ...small(1024, 1024) }), sign: () => some('signs', small(1024, 1024)) }, live = {};
  const keepPic = n => PICS[n]().then(t => (live[n] = t));
  const [meta, blob, far, cloud, light, layers, plants, mat1, mat2, sign] = await Promise.all([get('meta.json').then(r => r.json()), get('first/city.pack').then(gunzip), some('far'), pic('cloud', { mip: false, repeat: true }), ...Object.keys(PICS).map(keepPic)]);
  signal?.throwIfAborted();
  light.minFilter = THREE.LinearFilter; // neighbours in the light map have nothing to do with each other
  // One attribute pulled out of packed corners, padded to four bytes. Sharing the packed buffer would send it to the chip once per attribute.
  const loose = (C, off, stride, n, get, size, norm, later) => { const z = C.BYTES_PER_ELEMENT, src = new C(blob.buffer, blob.byteOffset + (off - off % z), (n - 1) * stride / z + get), out = new C(n * size), step = stride / z, copy = () => { for (let i = 0, a = 0, b = 0; i < n; i++, a += step, b += size) for (let k = 0; k < get; k++) out[b + k] = src[a + k]; }; copy(); const at = new THREE.BufferAttribute(out, size, norm); later?.push(() => { copy(); at.needsUpdate = true; }); return at; };
  const again = []; // what to send to the graphics chip once more when the rest of the city has landed
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n);
  const az = 204.7 * Math.PI / 180, el = 29.3 * Math.PI / 180, SUN = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)), MOON = new THREE.Vector3(-.62, -.55, .56).normalize();
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: SUN.clone() }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: new THREE.Vector3(1.50, 1.18, .83) }, uKL: { value: new THREE.Vector3(.36, .42, .52) } };
  // One-pixel black stand-ins until night is asked for, so daytime downloads and stores nothing extra.
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true; const darkA = new THREE.DataArrayTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); darkA.needsUpdate = true;
  U.uGlow = { value: dark };
  const rects = new THREE.DataTexture(new Uint8Array(meta.rect), 6, 8, THREE.RGBAFormat); rects.needsUpdate = true; const uRect = { value: rects }, uWin = { value: darkA }, uRoom = { value: darkA }, uLightN = { value: dark }, uGN = { value: dark };
  const col = a => new THREE.Vector3(...a);
  const uMean = { value: meta.mean.map(col) };
  const group = new THREE.Group(); group.name = 'Senso-ji'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mat = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const geoBytes = () => { let b = 0; const s = new Set(); root.traverse(o => { if (!o.geometry) return; const g = o.geometry; for (const a of [g.index, ...Object.values(g.attributes)]) { const d = a && (a.isInterleavedBufferAttribute ? a.data : a); if (d && !s.has(d)) { s.add(d); b += d.array.byteLength; } } }); return b; };

  // --- monuments: 16 bytes a corner
  for (const [i, c] of meta.bridge.entries()) {
    const g = new THREE.BufferGeometry(), o = c.v; g.setAttribute('position', loose(Int16Array, o, 16, c.n, 3, 4, true)); g.setAttribute('aM', loose(Uint8Array, o + 6, 16, c.n, 2, 4, true)); g.setAttribute('lit', loose(Uint16Array, o + 8, 16, c.n, 2, 2, true)); g.setAttribute('uvs', loose(Int16Array, o + 12, 16, c.n, 2, 2, false));
    g.setIndex(new THREE.BufferAttribute(view(c.big ? Uint32Array : Uint16Array, c.i, c.k), 1)); g.boundingSphere = new THREE.Sphere(col(c.mid), c.s * 1.5);
    const lite = new THREE.BufferGeometry(); for (const k in g.attributes) lite.setAttribute(k, g.attributes[k]); lite.setIndex(g.index); lite.boundingSphere = g.boundingSphere; lite.setDrawRange(0, c.lite);
    const m = put(g, mat(G.bridgeV, G.bridgeF, { uLight: { value: light }, uLay: { value: layers }, uSign: { value: sign }, uLightN, uMean, uMid: { value: col(c.mid) }, uSc: { value: c.s } }, { side: THREE.DoubleSide, ...(T.relief ? { defines: { RELIEF: 1 } } : {}) }), 0, 'monument ' + i); m.frustumCulled = true; m.userData = { c, full: g, lite };
  }
  const chunks = root.children.filter(o => o.userData.c);
  // --- poles and rails
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.instanceCount = n; return q; };
  { const w = view(Float32Array, meta.wires.o, meta.wires.n * 9), n = meta.wires.n, A = new Float32Array(n * 4), Bb = new Float32Array(n * 4), C = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); Bb.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(meta.sw[w[i * 9 + 8]], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
    put(g, mat(G.wireV, G.wireF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 60, 'poles and rails'); }
  // --- ground and sky
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, meta.land.v, meta.land.n * 3), 3)); g.setIndex(new THREE.BufferAttribute(view(Uint32Array, meta.land.i, meta.land.k), 1)); put(g, mat(G.landV, G.landF, { uFar: { value: far }, uM1: { value: mat1 }, uM2: { value: mat2 }, uGN, uC0: { value: new THREE.Vector2(...meta.c0) }, uLay: { value: layers }, uMean }, { side: THREE.DoubleSide }), 10, 'land'); }
  const inv = { value: new THREE.Matrix4() };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mat(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  // --- the city, streamed: only what this view needs, never more than the budget
  const house = new THREE.BufferGeometry(); { const p = [], n = [], q = (a, b) => { p.push(...a); for (let i = 0; i < a.length / 3; i++) n.push(...b); };
    for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z], A = c(-1, 0), Bq = c(1, 0), C = c(1, 1), D = c(-1, 1); q([...A, ...Bq, ...C, ...A, ...C, ...D], [nx, ny, 0]); }
    const e = (x, y) => [x, y, 2], r = x => [x, 0, 3]; q([...e(-1, -1), ...e(1, -1), ...r(1), ...e(-1, -1), ...r(1), ...r(-1)], [0, -1, 1]); q([...e(1, 1), ...e(-1, 1), ...r(-1), ...e(1, 1), ...r(-1), ...r(1)], [0, 1, 1]); q([...e(1, -1), ...e(1, 1), ...r(1)], [1, 0, 1]); q([...e(-1, 1), ...e(-1, -1), ...r(-1)], [-1, 0, 1]);
    house.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); house.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); }
  const card = new THREE.BufferGeometry(); { const k = .56, p = [[-k, -1], [k, -1], [1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k]]; card.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flatMap(q => [...q, 0])), 3)); card.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); }
  const S = [], uNearK = { value: 0 };
  const stream = (key, geo, words, cap, v, f, u, opt = {}) => {
    const M = meta[key], src = view(Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (words > 4) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    const mesh = put(g, mat(v, f, u, opt), 5, key);
    S.push({ M, src, buf, g, words, cap: Math.min(cap, M.n), k: key === 'trees' ? .85 : 1 }); return mesh; };
  const front = { uLay: { value: layers }, uMean, uWin, uRoom, uRect };
  stream('houses', house, 8, T.houses, G.houseV, G.buildF, front, { side: THREE.DoubleSide });
  { const c = meta.tower, o = blob.byteOffset + c.v, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(blob.buffer, o, c.n * 4), 4), 3, 0)); g.setAttribute('col', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(blob.buffer, o, c.n * 16), 16), 3, 12, true)); put(g, mat(G.towerV, G.towerF, {}, { side: THREE.DoubleSide }), 6, 'Skytree'); }
  // --- houses near the centre: one shared set of corners, and a list of triangles rebuilt when the view changes
  { const c = meta.build, o = c.v, g = new THREE.BufferGeometry(); g.setAttribute('position', loose(Int16Array, o, 20, c.n, 3, 4, false, again)); g.setAttribute('aL', loose(Uint8Array, o + 6, 20, c.n, 2, 4, true, again)); g.setAttribute('aU', loose(Int16Array, o + 8, 20, c.n, 2, 2, false, again)); g.setAttribute('aA', loose(Uint8Array, o + 12, 20, c.n, 4, 4, false, again)); g.setAttribute('aB', loose(Uint8Array, o + 16, 20, c.n, 4, 4, false, again));
    const cap = Math.min(T.build * 3, c.k), ix = new THREE.BufferAttribute(new Uint32Array(cap), 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); g.setDrawRange(0, 0); put(g, mat(G.buildV, G.buildF, front, { side: THREE.DoubleSide }), 4, 'houses near');
    S.push({ M: c, src: view(Uint32Array, c.i, c.k), buf: ix, g, words: 1, cap, k: 1, tri: true }); }
  stream('trees', card, 8, T.trees, G.treeV, G.treeF, { uPl: { value: plants }, uSize: { value: meta.plants.map(p => p[0]) }, uNearK }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // soft edges must not make the canvas itself see-through
     ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) });
  // --- the plants beside you, in real 3D. Their files come after the page is up; until then the pictures stand in.
  const [NC, NQ, NK] = T.near3d, ts = view(Int16Array, meta.trees.o, meta.trees.n * 8), nId = new Uint32Array(NC + 1), nR = new Float32Array(NC + 1), nAt = new THREE.Vector3(1e9, 0, 0), kin = []; let ncap = NC, nGoal = 0, leafTex = null;
  const loadNear = async () => { const [j, tex] = await Promise.all([get('full/plants3d.json').then(r => r.json()), etc ? etcPic('leaf') : layersFromStrip('leaf', 256, false, true)]), b = atob(j.z), raw = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); leafTex = tex;
    j.sp.forEach((q, i) => { const n = Math.min(q.cards, q.quad ? NQ * 6 : q.cards), skip = NQ < 300 ? Math.floor((q.bark - q.trunk) / 6) * 3 : 0, ib = new THREE.InterleavedBuffer(new Int16Array(u.buffer, q.v, q.nv * 6), 6), lb = new Uint8Array(q.nv * 4); for (let k = 0; k < q.nv; k++) lb.set(u.subarray(q.v + k * 12 + 8, q.v + k * 12 + 12), k * 4);
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aL', new THREE.BufferAttribute(lb, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, q.i, q.bark + q.cards).slice(skip, q.bark + n), 1)); const at = new THREE.InstancedInterleavedBuffer(new Int16Array(NC * 8), 8); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(at, 4, 0)); g.setAttribute('iS', new THREE.InterleavedBufferAttribute(at, 4, 4)); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
      const m = put(g, mat(G.nearV, G.nearF, { uLeaf: { value: tex }, uLay: { value: layers }, uNearK, uSp: { value: i }, uW: { value: q.w }, uCrown: { value: q.quad ? Math.sqrt(800 / NQ) ** .75 : 1 }, uLm: { value: new THREE.Vector3(...q.k).multiplyScalar(1.18) } }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 4, 'near plant ' + i); m.visible = false; m.updateMatrixWorld(true); kin.push({ g, m, at }); });
    renderer.initTexture(tex); nAt.set(1e9, 0, 0); };
  const beside = () => { // the closest plants for their size; if there are more than the cap, the switch-over distance shrinks instead
    nAt.copy(local); const M = meta.trees.t; let n = 0; for (let i = 0; i < M.length; i++) { const q = M[i]; if (Math.hypot(q[2] - local.x, q[3] - local.y) > q[4] + NK * 14) continue;
      for (let j = q[0], e = q[0] + q[1]; j < e; j++) { const o = j * 8, h = ts[o + 3] * .01, dx = ts[o] / 18 - local.x, dy = ts[o + 1] / 18 - local.y, dz = ts[o + 2] * .01 + h * .5 - local.z, r = Math.sqrt(dx * dx + dy * dy + dz * dz) / h; if (r > NK * 1.08 || (n > ncap && r >= nR[ncap])) continue; let k = Math.min(n, ncap); while (k > 0 && nR[k - 1] > r) { nR[k] = nR[k - 1]; nId[k] = nId[k - 1]; k--; } nR[k] = r; nId[k] = j; if (n <= ncap) n++; } }
    nGoal = n > ncap ? Math.min(NK, nR[ncap] * .96) : NK; const c = Math.min(n, ncap); for (const q of kin) q.g.instanceCount = 0;
    for (let i = 0; i < c; i++) { const o = nId[i] * 8, q = kin[Math.min(5, (ts[o + 4] & 65535) >> 12)], a = q.at.array, k = q.g.instanceCount++ * 8; for (let e = 0; e < 8; e++) a[k + e] = ts[o + e]; }
    for (const q of kin) { q.m.visible = q.g.instanceCount > 0; q.at.needsUpdate = true; } };
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(); let lastT = -1;
  // Choosing what to draw. One stream per frame, no memory allocated, so turning the camera never causes a hitch.
  const MAXT = 700, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = Array.from({ length: MAXT }, (_, i) => i); let turn = 0, stale = 0;
  const pick = (cam, s) => {
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let k = 0;
    for (let i = 0; i < M.length && k < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 40) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } tid[k] = i; dst[k++] = Math.max(1, l - q[4]); }
    for (let i = 0; i < k; i++) order[i] = i; for (let i = 1; i < k; i++) { const o = order[i], d = dst[o]; let j = i - 1; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    let th = T.lod * .0052 * vf / .47, tot = 0;
    for (let tries = 0; tries < 14; tries++) { tot = 0; for (let i = 0; i < k; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k * (dst[i] > 900 ? 1.35 : 1); let j = 0; while (j < 8 && e[j + 1] >= need) j++; const n = e[0] < need ? 0 : j === 8 ? q[1] : s.tri ? q[6][j] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(n, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words, src = s.src; for (let i = 0; i < k; i++) { const c = order[i], q = M[tid[c]], n = Math.min(cnt[c], s.cap - o) * w; if (n <= 0) continue;  const a = q[0] * w, b = o * w; for (let j = 0; j < n; j++) out[b + j] = src[a + j]; o += n / w; }
    if (record) s.used = Array.from({ length: k }, (_, c) => [tid[c], cnt[c]]); s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; if (s.tri) s.g.setDrawRange(0, o); else s.g.instanceCount = o;
  };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const loadNight = () => night ??= (async () => {
    const was = stage; stage = 'full/'; const all = Promise.all([fetch(base + 'full/night.json').then(r => r.json()), some('lightn', small(4096, 1024)), some('glow', small(1024, 1024)), etc ? etcPic('windows', { repeat: true }) : layersFromStrip('windows', 256), etc ? etcPic('rooms') : layersFromStrip('rooms', 256, false), some('groundn', small(1024, 1024))]); stage = was; const [j, ln, gl_, wn, rm, gn] = await all;
    const bin = atob(j.z), raw = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const f = (q, w) => new Float32Array(u.slice(q.o, q.o + q.n * w * 4).buffer), sp = f(j.sprites, 8), n = j.sprites.n, A = new Float32Array(n * 4), Bb = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); Bb.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const lg = inst(q, n); lg.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); lg.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4));
    const add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    extras.push(put(lg, mat(G.lampV, G.lampF, {}, add), 62, 'lamps'));
    for (const e of extras) { e.visible = false; e.updateMatrixWorld(true); } ln.minFilter = THREE.LinearFilter; ln.needsUpdate = true; U.uGlow.value = gl_; uWin.value = wn; uRoom.value = rm; uLightN.value = ln; uGN.value = gn; for (const t of [ln, gl_, wn, rm, gn]) renderer.initTexture(t);
  })().catch(e => { night = null; throw e; });
  const SL = [new THREE.Vector3(1.50, 1.18, .83), new THREE.Vector3(.012, .014, .022)], KL = [new THREE.Vector3(.36, .42, .52), new THREE.Vector3(.0200, .0205, .0265)], sv = new THREE.Vector3();
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(SL[0], SL[1], n); U.uKL.value.lerpVectors(KL[0], KL[1], n); U.uSun.value.copy(n < .5 ? SUN : MOON); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the rest of the city, sharper surfaces, 3D plants
  const refine = async (quiet = async () => {}) => {
    stage = 'full/'; const u = await gunzip(await get('full/city.pack')); await quiet(); new Uint8Array(blob.buffer, blob.byteOffset, blob.length).set(u); for (const f of again) { await quiet(); f(); } nAt.set(1e9, 0, 0); stale = S.length;
    for (const n of Object.keys(PICS)) { const was = live[n], now = await PICS[n](); await quiet(); signal?.throwIfAborted(); renderer.initTexture(now); await new Promise(r => setTimeout(r, 60)); await quiet(); root.traverse(o => { for (const v of Object.values(o.material?.uniforms ?? {})) if (v.value === was) v.value = now; }); live[n] = now; was.dispose(); }
    await quiet(); await loadNear();
  };
  const api = {
    group, tier: T, etc, meta, refine, nightFiles: [`${base}full/night.json`, ...['lightn', 'glow', 'windows', 'rooms', 'groundn'].map(n => `${base}full/${n}.${etc ? 'pack' : 'webp'}`)], prepareNight: () => loadNight(), /** With `record`: which houses and trees the last view drew, for opening-lists.json. */ get used() { return S.map(s => s.used); }, get gpuTextureBytes() { return gpuBytes; }, get geometryBytes() { return geoBytes(); }, sun: U.uSun.value.clone(),
    /** For a machine that is still slow at its lowest sharpness: draw a third less, up to four times. Returns false when there is nothing left to give. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S) if (s.k < 1) s.cap = Math.max(20, Math.round(s.cap * .66 / 3) * 3); ncap = Math.round(ncap * .5); nAt.set(1e9, 0, 0); stale = S.length; return true; }, eased: 0,
    /** Day or night. The first call for night downloads about a megabyte, then the light changes over two seconds. */
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    /** The lowest the camera may go here: a head above the ground. */
    lowest(east, north) { return api.height(east, north) + 1.6; },
    /** Height you can stand at. The yard and the streets are flat; the hall has steps and a veranda. */
    height(x, y) { const u = (x - 2.655) * .99543 - (y + 2.5) * .0955, v = (y + 2.5) * .99543 + (x - 2.655) * .0955; if (Math.abs(u) < 20.4 && Math.abs(v) < 19.6) return 3.1; if (Math.abs(u) < 10 && v < -19.6 && v > -24.02) return .85 + (v + 24.02) / 4.42 * 2.25; if (Math.abs(u) < 17.5 && v <= -19.6 && v > -28.1) return Math.min(.85, (v + 28.1) / 1.8 * .85); return 0; },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size);
      inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      // nearest buildings in full, the rest without their rafters; stop when the budget for this kind of device is spent
      let left = T.budget; for (const o of chunks) { const c = o.userData.c; const x = c.mid[0] - local.x, y = c.mid[1] - local.y, z = c.mid[2] - local.z, l = Math.hypot(x, y, z); o.userData.d = Math.max(0, l - c.s * .75); o.userData.see = l < c.s * 1.3 || (x * dir.x + y * dir.y + z * dir.z) / l > Math.cos(Math.min(3.1, .85 + Math.asin(Math.min(1, c.s / l)))); if (o.userData.see) left -= c.lite / 3; }
      chunks.sort((a, b) => a.userData.d - b.userData.d); for (const o of chunks) { const { c, d } = o.userData, x = (c.k - c.lite) / 3, full = o.userData.see && d < T.full && left > x; if (full) left -= x; o.geometry = full ? o.userData.full : o.userData.lite; }
      if (kin.length) { if (nAt.distanceToSquared(local) > 1.5) beside(); uNearK.value = nGoal < uNearK.value ? nGoal : Math.min(nGoal, uNearK.value + step * NK * .8); }
      if (lastT < 0) { for (const q of S) pick(cam, q); lastT = t; last.copy(local); ld.copy(dir); }
      else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; }
      else if (local.distanceToSquared(last) > 40 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; }
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(live), far, cloud, dark, darkA, uGN.value, U.uGlow.value, uWin.value, uRoom.value, rects, uLightN.value, leafTex ?? dark]) x.dispose(); },
  };
  return api;
}
