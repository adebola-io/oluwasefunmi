// Lekki-Ikoyi Link Bridge and the city around it, for any Three.js scene.
//   const lagos = await createLagos(renderer, { base: './assets/' }); scene.add(lagos.group);
//   each frame: lagos.update(camera, seconds);
// The group is Y-up and in metres. Origin: the middle of the pylon, at water level. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import * as SHORE from './shore.js';
import { take as fetch } from '../early';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, parts: 700, reach: 80, near3d: [6, 230, 4.6], tanks: 90, houses: 8500,  trees: 6500,  shore: 0,   leafy: false, aniso: 1, lod: 1.25, near: 2048, layer: 256 },
  medium: { name: 'medium', dpr: 1.75, parts: 1400, reach: 110, near3d: [12, 360, 6], tanks: 200, houses: 12000, trees: 12000,  shore: 1, leafy: true,  aniso: 4, lod: 1.0, near: 2048, layer: 256 },
  high:   { name: 'high',   dpr: 2, parts: 5000, reach: 190, near3d: [44, 800, 9],    tanks: 500, houses: 26000, trees: 26000, shore: 2, leafy: true,  aniso: 8, lod: .5, near: 2048, layer: 512 },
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

export async function createLagos(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, record = false, signal, onProgress = () => {} } = {}) {
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = renderer.getContext().getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext();
  const etc = compressed && T.name !== 'high' && !!gl.getExtension('WEBGL_compressed_texture_etc');
  let stage = 'first/', got = 0; const get = async (n) => { // progress counts files, weighted by nothing: twelve in the first pack
    const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = await r.blob(); onProgress(Math.min(1, ++got / 12)); return new Response(b); };
  let gpuBytes = 0;
  const setup = (t, { repeat = false, mip = true, aniso = 16 } = {}) => { t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const bmp = async (n, w, h) => createImageBitmap(await (await get(stage + n + '.webp')).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, o.w, o.h), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; gpuBytes += b.width * b.height * 4 * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // Pictures the phone's graphics chip reads as they are: no decoding, an eighth of the memory.
  const etcPic = async (n, o = {}) => {
    const u = await gunzip(await get(stage + n + '.pack')), d = new DataView(u.buffer, u.byteOffset), w = d.getUint32(0, true), h = d.getUint32(4, true), layers = d.getUint32(8, true), lv = d.getUint32(12, true); let p = 16 + lv * 4; const m = [];
    for (let i = 0; i < lv; i++) { const s = d.getUint32(16 + i * 4, true); m.push({ data: u.subarray(p, p + s), width: Math.max(1, w >> i), height: Math.max(1, h >> i) }); p += s; gpuBytes += s; }
    const t = layers > 1 ? new THREE.CompressedArrayTexture(m, w, h, layers, n === 'leaf' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType) : new THREE.CompressedTexture(m, w, h, n === 'plants' || n === 'matmap' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType);
    return setup(t, o);
  };
  const layersFromStrip = async (name = 'layers', s = stage === 'first/' ? Math.min(256, T.layer) : T.layer, repeat = true, cut = false) => {
    const r = await (await get(stage + name + '.webp')).blob(), b = await createImageBitmap(r, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), cols = name === 'layers' ? 2 : 1, q = b.width / cols, n = b.height / q * cols / (cut ? 2 : 1), c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(s * s * 4 * n);
    for (let i = 0; i < n; i++) { x.setTransform(1, 0, 0, -1, 0, s); x.drawImage(b, i % cols * q, (i / cols | 0) * q, q, q, 0, 0, s, s); a.set(x.getImageData(0, 0, s, s).data, i * s * s * 4); if (cut) { x.drawImage(b, 0, (i + n) * b.width, b.width, b.width, 0, 0, s, s); const d = x.getImageData(0, 0, s, s).data; for (let k = 0; k < s * s; k++) a[(i * s * s + k) * 4 + 3] = d[k * 4]; } await breathe(); }
    const t = new THREE.DataArrayTexture(a, s, s, n); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpuBytes += a.length * 1.333; return setup(t, { repeat });
  };
  const small = (w, h) => stage === 'first/' ? {} : T.name === 'high' ? {} : { w, h };       // only used by a phone that cannot read ETC2
  // The ground's mask is four unrelated things in one. Where the chip packs it tightly, that is in two pictures, and this is the second.
  const HALF = { uMatB: { value: null }, uPair: { value: 0 } }, halved = t => { t.userData.split = second => { HALF.uMatB.value = second; HALF.uPair.value = 1; }; return t; };
  const some = (n, o) => etc ? etcPic(n, o) : pic(n, o);
  let [meta, blob, map, light, near, far, layers, ripple, cloud, wsh, plants, matmap] = await Promise.all([
    get('meta.json').then(r => r.json()), get('first/city.pack').then(gunzip), some('bridge', small(1024, 1024)), some('light'),
    some('near'), some('far'), etc ? etcPic('layers', { repeat: true }) : layersFromStrip(), pic('ripple', { repeat: true }), pic('cloud', { mip: false, repeat: true }), pic('wshadow', {}), some('plants', { aniso: 2, ...small(1536, 1536) }), some('matmap', small(2048, 2048)).then(halved)]);
  signal?.throwIfAborted();
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n);
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(Math.sin(4.1015) * .829, Math.cos(4.1015) * .829, .5592) }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: new THREE.Vector3(1.24, 1.066, .843) }, uKL: { value: new THREE.Vector3(.286, .374, .506) } };
  // One-pixel black stand-ins until night is asked for, so daytime downloads and stores nothing extra.
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true; const darkA = new THREE.DataArrayTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); darkA.needsUpdate = true;
  U.uGlow = { value: dark }; const uWin = { value: darkA }, uRoom = { value: darkA }, uLightN = { value: dark };
  const rects = new THREE.DataTexture(new Uint8Array(meta.wall.rect), 6, 19, THREE.RGBAFormat); rects.needsUpdate = true; const uRect = { value: rects };
  const col = a => new THREE.Vector3(...a);
  const TINT = [[1.0, 1.0, .98], [.96, .94, .88], [.80, .81, .82], [.95, .88, .72], [.84, .73, .58], [1.02, 1.01, .99], [.62, .62, .62], [.93, .90, .86]].map(col);
  const uMean = { value: meta.mean.map(col) };
  const group = new THREE.Group(); group.name = 'Lagos'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mat = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o });
  // The reflection is the same geometry drawn once more, upside down. No second render target, no extra memory.
  const both = (make, ord) => [1, -1].map(s => { const m = make(s); m.uniforms.uFlip = { value: s }; if (s < 0 && m.side === THREE.FrontSide) m.side = THREE.BackSide; m.userData.order = s < 0 ? ord - 20 : ord; return m; });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const geoBytes = () => { let b = 0; const s = new Set(); root.traverse(o => { if (!o.geometry) return; const g = o.geometry; for (const a of [g.index, ...Object.values(g.attributes)]) { const d = a && (a.isInterleavedBufferAttribute ? a.data : a); if (d && !s.has(d)) { s.add(d); b += d.array.byteLength; } } }); return b; };

  // --- bridge
  for (const [i, c] of meta.bridge.entries()) {
    const g = new THREE.BufferGeometry(), i16 = new THREE.InterleavedBuffer(view(Int16Array, c.v, c.n * 10), 10); // one buffer, 20 bytes a corner; the shader unpacks it
    g.setAttribute('position', new THREE.InterleavedBufferAttribute(i16, 3, 0, true)); g.setAttribute('uvs', new THREE.InterleavedBufferAttribute(i16, 4, 4, false)); g.setAttribute('lit', new THREE.InterleavedBufferAttribute(i16, 2, 8, false));
    g.setIndex(new THREE.BufferAttribute(view(c.big ? Uint32Array : Uint16Array, c.i, c.k), 1)); g.boundingSphere = new THREE.Sphere(col(c.mid), c.s * 1.5);
    const lite = new THREE.BufferGeometry(); for (const k in g.attributes) lite.setAttribute(k, g.attributes[k]); lite.setIndex(g.index); lite.boundingSphere = g.boundingSphere; lite.setDrawRange(0, c.lite); // same buffers, shorter list
    both(s => mat(G.bridgeV, G.bridgeF, { uMap: { value: map }, uLight: { value: light }, uLay: { value: layers }, uLightN, uMid: { value: col(c.mid) }, uSc: { value: c.s } }), 0).forEach((m, k) => { const o = put(k ? lite : g, m, m.userData.order, (k ? 'bridge mirror ' : 'bridge ') + i); o.frustumCulled = true; o.userData = { c, full: g, lite, mirror: k }; });
  }
  const chunks = root.children.filter(o => o.userData.c);
  // --- cables, lamps, pylons
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.instanceCount = n; return q; };
  { const w = view(Float32Array, meta.wires.o, meta.wires.n * 9), n = meta.wires.n, A = new Float32Array(n * 4), Bb = new Float32Array(n * 4), C = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); Bb.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(meta.sw[w[i * 9 + 8]], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
    both(() => mat(G.wireV, G.wireF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0).forEach((m, k) => { let q = g; if (k) { q = g.clone(); q.instanceCount = meta.bridgeWires; } put(q, m, k ? 40 : 60, k ? 'cables mirror' : 'cables'); }); }
  // --- ground, sky, water
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, meta.land.v, meta.land.n * 3), 3)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, meta.land.i, meta.land.k), 1)); put(g, mat(G.landV, G.landF, { uNear: { value: near }, uFar: { value: far }, uMat: { value: matmap }, ...HALF, uLay: { value: layers }, uMean }), 10, 'land'); }
  const inv = { value: new THREE.Matrix4() };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mat(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  { const g = new THREE.BufferGeometry(), r = 16000; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-r, -r, 0, r, -r, 0, r, r, 0, -r, r, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    put(g, mat(G.landV, G.waterF, { uRip: { value: ripple }, uWs: { value: wsh }, uWsR: { value: new THREE.Vector4(...meta.ws) } }, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 50, 'water'); }
  // --- the city, streamed: only what this view needs, never more than the budget
  const house = new THREE.BufferGeometry(); { const p = [], n = [], q = (a, b) => { p.push(...a); for (let i = 0; i < a.length / 3; i++) n.push(...b); };
    for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z], A = c(-1, 0), Bq = c(1, 0), C = c(1, 1), D = c(-1, 1); q([...A, ...Bq, ...C, ...A, ...C, ...D], [nx, ny, 0]); }
    const e = (x, y) => [x, y, 2], r = x => [x, 0, 3]; q([...e(-1, -1), ...e(1, -1), ...r(1), ...e(-1, -1), ...r(1), ...r(-1)], [0, -1, 1]); q([...e(1, 1), ...e(-1, 1), ...r(-1), ...e(1, 1), ...r(-1), ...r(1)], [0, 1, 1]); q([...e(1, -1), ...e(1, 1), ...r(1)], [1, 0, 1]); q([...e(-1, 1), ...e(-1, -1), ...r(-1)], [-1, 0, 1]);
    house.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); house.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); }
  const card = new THREE.BufferGeometry(); { const k = .56, p = [[-k, -1], [k, -1], [1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k]]; card.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flatMap(q => [...q, 0])), 3)); card.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); }
  const S = [], uNearK = { value: 0 };
  // What stands by the water is mirrored whole, all the time. Picking the nearest for each view made reflections come and go.
  const mirrored = [], shore = (lists, src, words, g2) => { // the upside-down copy keeps its own short list, which never changes
    const at = lists.flatMap(l => { let i = 0; return l.split('.').map(s => i += parseInt(s, 36)); }), a = new Int16Array(at.length * words), b = new THREE.InstancedInterleavedBuffer(a, words); g2.setAttribute('iP', new THREE.InterleavedBufferAttribute(b, 4, 0)); if (words > 4) g2.setAttribute('iS', new THREE.InterleavedBufferAttribute(b, 4, 4));
    const fill = () => { let n = 0; for (const i of at) if (src[i * words + 2]) { for (let j = 0; j < words; j++) a[n * words + j] = src[i * words + j]; n++; } g2.instanceCount = n; b.needsUpdate = true; }; fill(); mirrored.push(fill); };
  const stream = (key, geo, words, cap, v, f, u, opt = {}) => {
    const M = meta[key], src = view(Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (words > 4) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    const m = both(() => mat(v, f, u, opt), 0), mesh = put(g, m[0], 5, key); if (SHORE[key] && T.shore) { const g2 = inst(geo, 0); shore(SHORE[key].slice(0, T.shore), src, words, g2); put(g2, m[1], -10, key + ' mirror'); }
    S.push({ M, src, buf, g, words, cap: Math.min(cap, M.n), k: key === 'houses' ? 1 : .85 }); return mesh; };
  stream('houses', house, 8, T.houses, G.houseV, G.houseF, { uLay: { value: layers }, uMean, uWin, uRoom, uRect, uTint: { value: TINT } }, { side: THREE.DoubleSide });
  stream('trees', card, 4, T.trees, G.treeV, G.treeF, { uPl: { value: plants }, uSize: { value: meta.plants.map(p => p[0]) }, uNearK }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // soft edges must not make the canvas itself see-through
     ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) });
  // --- water tanks on stands
  { const p = [], n = [], q = [], tri = (a, b, c, part) => { const u = new THREE.Vector3(...a), v = new THREE.Vector3(...b), w = new THREE.Vector3(...c), m = v.clone().sub(u).cross(w.clone().sub(u)).normalize(); for (const x of [a, b, c]) { p.push(...x); n.push(m.x, m.y, m.z); q.push(part); } }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
    for (const [x, y] of [[-.62, -.62], [.62, -.62], [.62, .62], [-.62, .62]]) { const t = .06, k = [[x - t, y - t], [x + t, y - t], [x + t, y + t], [x - t, y + t]]; for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; quad([...a, 0], [...b, 0], [...b, 1], [...a, 1], 0); } }
    { const t = .8, k = [[-t, -t], [t, -t], [t, t], [-t, t]]; for (let i = 0; i < 4; i++) { const a = k[i], b = k[(i + 1) % 4]; quad([...a, -.08], [...b, -.08], [...b, 0], [...a, 0], 1); } }
    const N = 10, ring = [[.72, 0], [.75, .12], [.75, 1.15], [.60, 1.42], [.22, 1.52]], at = (r, i, z) => [r * Math.cos(i * 6.2832 / N), r * Math.sin(i * 6.2832 / N), z]; for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) quad(at(ring[j][0], i, ring[j][1]), at(ring[j][0], i + 1, ring[j][1]), at(ring[j + 1][0], i + 1, ring[j + 1][1]), at(ring[j + 1][0], i, ring[j + 1][1]), 1); for (let i = 1; i < N - 1; i++) tri(at(.22, 0, 1.52), at(.22, i, 1.52), at(.22, i + 1, 1.52), 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(q), 1)); stream('tanks', g, 4, T.tanks, G.tankV, G.plainF, {}); }
  // --- what sticks out of the walls: only on houses close by, only on the sides you can see, never more than the cap
  const PW = 16, pBuf = new THREE.InstancedInterleavedBuffer(new Int16Array(T.parts * PW), PW); pBuf.setUsage(THREE.DynamicDrawUsage); let pGeo;
  { const p = [], n = [], f = (a, b, c, d, m) => { for (const v of [a, b, c, a, c, d]) { p.push(...v); n.push(...m); } }; f([-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]); f([-1, 1, 1], [1, 1, 1], [1, 1, 0], [-1, 1, 0], [0, 1, 0]); f([-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1], [0, -1, 0]); f([1, -1, 1], [1, -1, 0], [1, 1, 0], [1, 1, 1], [1, 0, 0]); f([-1, -1, 0], [-1, -1, 1], [-1, 1, 1], [-1, 1, 0], [-1, 0, 0]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); pGeo = inst(g, 0); ['iA', 'iB', 'iC', 'iD'].forEach((k, i) => pGeo.setAttribute(k, new THREE.InterleavedBufferAttribute(pBuf, 4, i * 4)));
    put(pGeo, mat(G.partV, G.partF, { uLay: { value: layers }, uRoom, uTint: { value: TINT }, uReach: { value: T.reach } }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 6, 'wall parts'); }
  const KIT = meta.wall.kit, FACE = [[1, 0, 0], [-1, 0, 1], [0, 1, .5], [0, -1, -.5]], hs = view(Int16Array, meta.houses.o, meta.houses.n * 8), pout = pBuf.array, near2 = new Uint16Array(64), at = new THREE.Vector3(1e9, 0, 0); let pn = 0;
  const partsOf = i => { // the same sums as the house shader: how many bays and floors, and where each picture starts
    const o = i * 8, z = hs[o + 6] & 65535, sty = z & 31; if (sty > 17 || sty === 16) return; const hx = hs[o], hy = hs[o + 1], W = hs[o + 2] * .01, D = hs[o + 3] * .01, h = hs[o + 4] * .01, an = hs[o + 5] / 32767 * Math.PI, hip = z >> 5 & 1, tint = z >> 7 & 7, sd = z >> 10, par = !hip && h > 4.2 ? .75 : 0, fl = Math.max(1, Math.floor((h - par) / 3.1 + .5)), dx = at.x - hx / 7, dy = at.y - hy / 7, mv = (h - par) / (fl * .5), off = (sd % 2) * .5, zc = at.z - 1.5;
    for (let f = 0; f < 4; f++) { const F = FACE[f], a = an + F[2] * Math.PI, nx = Math.cos(a), ny = Math.sin(a), half = (f < 2 ? W : D) * .5, L = f < 2 ? D : W; if (dx * nx + dy * ny < half) continue; const bays = Math.max(1, Math.floor(L / 3.4 + .5)), mu = 2 * L / bays, u1 = off + bays * .5, v1 = fl * .5, ia = Math.round(Math.atan2(ny, nx) / Math.PI * 32767);
      if (pn < pcap && h > 2.6) { // the edge of the roof: a thick eave on pitched roofs, a small coping on flat ones
        const k = pn++ * PW, ov = hip ? .45 : 0, t = hip ? .24 : .16; pout[k] = hx; pout[k + 1] = hy; pout[k + 2] = ia; pout[k + 4] = (half - .02) * 100; pout[k + 5] = 0; pout[k + 6] = (hip ? h - ov * .25 - t * .55 : h - t * .4) * 100; pout[k + 8] = (L + ov * 2 + (hip ? .06 : .16)) * 100; pout[k + 9] = t * 100; pout[k + 10] = (ov + .08) * 100; pout[k + 11] = 26 * 8 + tint * 256; pout[k + 12] = 0; pout[k + 13] = 0; pout[k + 14] = Math.min(31, L / 3) * 1024; pout[k + 15] = 60; }
      for (let v = 0; v < v1; v++) { const z0 = v * mv; const list = KIT[sty === 2 && v > 0 ? 1 : sty]; if (Math.abs(zc - z0) > T.reach) continue; for (let u = 0; u < u1; u++) {for (let e = 0; e < list.length; e++) { const q = list[e], a0 = Math.max(off, u + q[2]), a1 = Math.min(u1, u + q[4]), b0 = Math.max(0, v + q[3]), b1 = Math.min(v1, v + q[5]); if (a1 - a0 < Math.min(.45, q[4] - q[2]) * .6 || b1 - b0 < (q[5] - q[3]) * .6 || (q[1] > .8 && b1 * mv < 2.3 && q[0] !== 3) || b0 * mv < .3) continue; if (pn >= pcap) return;
        const k = pn++ * PW; pout[k] = hx; pout[k + 1] = hy; pout[k + 2] = ia; pout[k + 4] = half * 100; pout[k + 5] = ((a0 + a1) * .5 - off - bays * .25) * mu * 100; pout[k + 6] = (b0 + b1) * .5 * mv * 100; pout[k + 8] = (a1 - a0) * mu * 100; pout[k + 9] = (b1 - b0) * mv * 100; pout[k + 10] = q[1] * 100; pout[k + 11] = q[0] + (sty === 2 && v > 0 ? 1 : sty) * 8 + tint * 256; pout[k + 12] = a0 * 1024; pout[k + 13] = b0 * 1024; pout[k + 14] = a1 * 1024; pout[k + 15] = b1 * 1024; }} } } };
  let ring = 3, nk = 0, pcap = T.parts; // one ring of houses a frame, nearest first, so the cap only ever cuts the farthest; the finished list goes up in one piece
  const parts = () => {
    const M = meta.houses.t; if (ring > 2) { pn = nk = ring = 0; at.copy(local); for (let i = 0; i < M.length && nk < 64; i++) if (Math.hypot(M[i][2] - at.x, M[i][3] - at.y) < M[i][4] + T.reach) near2[nk++] = i; }
    const lo = ring ? T.reach * (ring * .3) : -1, hi = T.reach * (ring > 1 ? 1 : ring * .3 + .3); for (let i = 0; i < nk && pn < pcap; i++) { const q = M[near2[i]]; for (let j = q[0], e = q[0] + q[1]; j < e; j++) { const dx = hs[j * 8] / 7 - at.x, dy = hs[j * 8 + 1] / 7 - at.y, d = Math.sqrt(dx * dx + dy * dy) - (hs[j * 8 + 2] + hs[j * 8 + 3]) * .0025; if (d > lo && d <= hi) partsOf(j); } }
    if (++ring > 2) { pBuf.clearUpdateRanges(); pBuf.addUpdateRange(0, pn * PW); pBuf.needsUpdate = true; pGeo.instanceCount = pn; } };
  // --- the plants beside you, in real 3D. Their files come after the page is up; until then the pictures stand in.
  const [NC, NQ, NK] = T.near3d, ts = view(Int16Array, meta.trees.o, meta.trees.n * 4), nId = new Uint32Array(NC + 1), nR = new Float32Array(NC + 1), nAt = new THREE.Vector3(1e9, 0, 0), kin = []; let ncap = NC, nGoal = 0, leafTex = null;
  const loadNear = async () => { const [j, tex] = await Promise.all([get('full/plants3d.json').then(r => r.json()), etc ? etcPic('leaf') : layersFromStrip('leaf', 256, false, true)]), b = atob(j.z), raw = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); leafTex = tex;
    j.sp.forEach((q, i) => { const n = Math.min(q.cards, q.quad ? NQ * 6 : q.cards), skip = NQ < 300 ? Math.floor((q.bark - q.trunk) / 6) * 3 : 0, ib = new THREE.InterleavedBuffer(new Int16Array(u.buffer, q.v, q.nv * 6), 6), lb = new Uint8Array(q.nv * 4); for (let k = 0; k < q.nv; k++) lb.set(u.subarray(q.v + k * 12 + 8, q.v + k * 12 + 12), k * 4);
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aL', new THREE.BufferAttribute(lb, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, q.i, q.bark + q.cards).slice(skip, q.bark + n), 1)); const at = new THREE.InstancedBufferAttribute(new Int16Array(NC * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', at); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
      const m = put(g, mat(G.nearV, G.nearF, { uLeaf: { value: tex }, uLay: { value: layers }, uNearK, uSp: { value: i }, uW: { value: q.w }, uCrown: { value: q.quad ? Math.sqrt(800 / NQ) ** .75 : 1 }, uLm: { value: new THREE.Vector3(...q.k).multiplyScalar(1.18) } }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 4, 'near plant ' + i); m.visible = false; m.updateMatrixWorld(true); kin.push({ g, m, at }); });
    renderer.initTexture(tex); nAt.set(1e9, 0, 0); };
  const beside = () => { // the closest plants for their size; if there are more than the cap, the switch-over distance shrinks instead
    nAt.copy(local); const M = meta.trees.t; let n = 0; for (let i = 0; i < M.length; i++) { const q = M[i]; if (Math.hypot(q[2] - local.x, q[3] - local.y) > q[4] + NK * 14) continue;
      for (let j = q[0], e = q[0] + q[1]; j < e; j++) { const o = j * 4, h = ts[o + 2] * .01, dx = ts[o] / 7 - local.x, dy = ts[o + 1] / 7 - local.y, dz = 1.5 + h * .5 - local.z, r = Math.sqrt(dx * dx + dy * dy + dz * dz) / h; if (r > NK * 1.08 || (n > ncap && r >= nR[ncap])) continue; let k = Math.min(n, ncap); while (k > 0 && nR[k - 1] > r) { nR[k] = nR[k - 1]; nId[k] = nId[k - 1]; k--; } nR[k] = r; nId[k] = j; if (n <= ncap) n++; } }
    nGoal = n > ncap ? Math.min(NK, nR[ncap] * .96) : NK; const c = Math.min(n, ncap); for (const q of kin) q.g.instanceCount = 0;
    for (let i = 0; i < c; i++) { const o = nId[i] * 4, q = kin[Math.min(5, (ts[o + 3] & 65535) >> 12)], a = q.at.array, k = q.g.instanceCount++ * 4; a[k] = ts[o]; a[k + 1] = ts[o + 1]; a[k + 2] = ts[o + 2]; a[k + 3] = ts[o + 3]; }
    for (const q of kin) { q.m.visible = q.g.instanceCount > 0; q.at.needsUpdate = true; } };
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(); let lastT = -1;
  // Choosing what to draw. One stream per frame, no memory allocated, so turning the camera never causes a hitch.
  const MAXT = 700, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = Array.from({ length: MAXT }, (_, i) => i); let turn = 0, stale = 0;
  const pick = (cam, s) => {
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let k = 0;
    for (let i = 0; i < M.length && k < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 40) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } tid[k] = i; dst[k++] = Math.max(1, l - q[4]); }
    for (let i = 0; i < k; i++) order[i] = i; for (let i = 1; i < k; i++) { const o = order[i], d = dst[o]; let j = i - 1; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    let th = T.lod * .0042 * vf / .47, tot = 0;
    for (let tries = 0; tries < 14; tries++) { tot = 0; for (let i = 0; i < k; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k * (dst[i] > 900 ? 1.35 : 1); let j = 0; while (j < 8 && e[j + 1] >= need) j++; const n = e[0] < need ? 0 : j === 8 ? q[1] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(n, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words, src = s.src; for (let i = 0; i < k; i++) { const c = order[i], q = M[tid[c]], n = Math.min(cnt[c], s.cap - o) * w; if (n <= 0) continue; const a = q[0] * w, b = o * w; for (let j = 0; j < n; j++) out[b + j] = src[a + j]; o += n / w; }
    if (record) s.used = Array.from({ length: k }, (_, c) => [tid[c], cnt[c]]); s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; s.g.instanceCount = o;
  };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const rest = () => new Promise(r => setTimeout(r, 34)); // two frames, so nothing heavy lands on top of something else heavy
  const loadNight = () => night ??= (async () => {
    const [j, ln, gl_, wn, rm] = await Promise.all([fetch(base + 'full/night.json').then(r => r.json()), some('lightn'), some('glow', { w: 2048, h: 1384 }), etc ? etcPic('windows', { repeat: true }) : layersFromStrip('windows', 256), etc ? etcPic('rooms') : layersFromStrip('rooms', 256, false)]);
    const bin = atob(j.z), raw = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    for (const t of [ln, gl_, wn, rm]) { await rest(); renderer.initTexture(t); }
    let o = 0; for (const [i, n] of j.n.entries()) { await rest(); const a = new THREE.BufferAttribute(u.slice(o, o + n * 4), 4, true); o += n * 4; for (const c of chunks) if (c.userData.c === meta.bridge[i]) { c.userData.full.setAttribute('nit', a); c.userData.lite.setAttribute('nit', a); } }
    await rest();
    const f = (q, w) => new Float32Array(u.slice(q.o, q.o + q.n * w * 4).buffer), sp = f(j.sprites, 8), n = j.sprites.n, A = new Float32Array(n * 4), Bb = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); Bb.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const lg = inst(q, n); lg.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); lg.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4));
    const add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    both(() => mat(G.lampV, G.lampF, {}, add), 0).forEach((m, k) => extras.push(put(lg, m, k ? 41 : 62, k ? 'lamps mirror' : 'lamps')));
    const st = f(j.strips, 6), sg = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(st, 6); sg.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); sg.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 3)); both(() => mat(G.stripV, G.stripF, { uLay: { value: layers } }, { ...add, side: THREE.FrontSide }), 0).forEach((m, k) => extras.push(put(sg, m, k ? 42 : 61, k ? 'strips mirror' : 'strips')));
    for (const e of extras) { e.visible = false; e.updateMatrixWorld(true); } U.uGlow.value = gl_; uWin.value = wn; uRoom.value = rm; uLightN.value = ln;
  })().catch(e => { night = null; throw e; });
  const SL = [new THREE.Vector3(1.24, 1.066, .843), new THREE.Vector3(.066, .084, .125)], KL = [new THREE.Vector3(.286, .374, .506), new THREE.Vector3(.036, .043, .062)];
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(SL[0], SL[1], n); U.uKL.value.lerpVectors(KL[0], KL[1], n); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the rest of the city, sharper surfaces, 3D plants
  const swap = (was, now) => { root.traverse(o => { for (const u of Object.values(o.material?.uniforms ?? {})) if (u.value === was) u.value = now; }); was.dispose(); return now; };
  const refine = async (quiet = async () => {}) => {
    stage = 'full/'; const u = await gunzip(await get('full/city.pack')); await quiet(); new Uint8Array(blob.buffer, blob.byteOffset, blob.length).set(u); for (const f of mirrored) f(); at.set(1e9, 0, 0); nAt.set(1e9, 0, 0); stale = S.length;
    const next = async (was, load) => { const t = await load(); await quiet(); signal?.throwIfAborted(); renderer.initTexture(t); await new Promise(r => setTimeout(r, 60)); await quiet(); return swap(was, t); }; // one at a time, with a rest between uploads
    matmap = await next(matmap, () => some('matmap', small(2048, 2048)).then(halved)); layers = await next(layers, () => etc ? etcPic('layers', { repeat: true }) : layersFromStrip()); plants = await next(plants, () => some('plants', { aniso: 2, ...small(1536, 1536) })); near = await next(near, () => some('near')); far = await next(far, () => some('far', { w: 2048, h: 1384 })); // whole blocks of four, or it could not be packed
    await quiet(); await loadNear();
  };
  const api = {
    group, tier: T, etc, meta, refine, /** With `record`: which houses, trees and tanks the last view drew, for opening-lists.json. */ get used() { return S.map(s => s.used); }, get gpuTextureBytes() { return gpuBytes; }, get geometryBytes() { return geoBytes(); }, sun: U.uSun.value.clone(),
    /** For a machine that is still slow at its lowest sharpness: fewer trees, twice at most. Never fewer buildings. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S.slice(1)) { s.cap = Math.max(20, Math.round(s.cap * .7)); } ncap = Math.round(ncap * .6); nAt.set(1e9, 0, 0); stale = S.length; return true; }, eased: 0,
    /** Day or night. The first call for night downloads about a megabyte, then the light changes over two seconds. */
    nightFiles: [`${base}full/night.json`, ...['lightn', 'glow', 'windows', 'rooms'].map(n => `${base}full/${n}.${etc ? 'pack' : 'webp'}`)], prepareNight: () => loadNight(),
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    /** Position and height of the road centre, 0 to 1 from the Ikoyi end to the Lekki end, in the group's own space. */
    road(k, out = new THREE.Vector3()) { const p = view(Float32Array, meta.path.o, meta.path.n * 5), x = Math.min(.9999, Math.max(0, k)) * (meta.path.n - 1), i = Math.floor(x), f = x - i, g = j => p[i * 5 + j] * (1 - f) + p[i * 5 + 5 + j] * f; return out.set(g(0), g(2), -g(1)); },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size);
      inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      for (const o of chunks) if (!o.userData.mirror) { const c = o.userData.c, d = Math.max(0, Math.hypot(local.x - c.mid[0], local.y - c.mid[1], local.z - c.mid[2]) - c.s); o.geometry = d > 420 * (1.6 - T.lod * .5) ? o.userData.lite : o.userData.full; }
      if (kin.length) { if (nAt.distanceToSquared(local) > 1.5) beside(); uNearK.value = nGoal < uNearK.value ? nGoal : Math.min(nGoal, uNearK.value + step * NK * .8); }
      if (lastT < 0) { for (const q of S) pick(cam, q); parts(); parts(); parts(); lastT = t; last.copy(local); ld.copy(dir); }
      else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; }
      else if (ring < 3 || at.distanceToSquared(local) > 12) parts();
      else if (local.distanceToSquared(last) > 60 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; }
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [map, light, near, far, layers, ripple, cloud, wsh, plants, matmap, dark, darkA, U.uGlow.value, uWin.value, uRoom.value, rects, uLightN.value, leafTex ?? dark]) x.dispose(); },
  };
  return api;
}
/** Keeps the picture smooth: when frames run late it draws fewer pixels, and gives them back when there is room. */
export function createPace(renderer, max, onSlow = () => {}) {
  let r = max, sum = 0, n = 0, hold = 0, bad = 0; renderer.setPixelRatio(r);
  return { get ratio() { return r; }, tick(dt) { // a gap of over a second is a hidden tab, not a slow machine
    if (dt > 1) return; sum += dt; if (++n < 45 && (sum < 1.5 || n < 4)) return; const a = sum / n; sum = n = 0; if (hold > 0) { hold--; return; }
    if (a > .0215 && r > .7) { r = Math.max(.7, r * (a > .06 ? .6 : .86)); renderer.setPixelRatio(r); hold = 1; }
    else if (a > .030) { if (++bad > 1) { bad = 0; onSlow(); hold = 1; } }
    else { bad = 0; if (a < .0172 && r < max) { r = Math.min(max, r * 1.07); renderer.setPixelRatio(r); hold = 4; } } } };
}
