// The Statue of Liberty and New York Harbor, for any Three.js scene.
//   const liberty = await createLiberty(renderer, { base: './assets/' }); scene.add(liberty.group);
//   each frame: liberty.update(camera, seconds);
// The group is Y-up and in metres. Origin: the axis of the pedestal, at water level. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import { take as fetch } from '../early';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, near3d: [6, 300, 4.6], houses: 3500,  trees: 3200,  mirrorHouses: 0,    mirrorTrees: 0,    leafy: false, aniso: 2, lod: 1.25, fig: [70, 330], solid: .55, layer: 256 },
  medium: { name: 'medium', dpr: 1.75, near3d: [7, 420, 5.4], houses: 3700, trees: 3600,  mirrorHouses: 0,  mirrorTrees: 0,  leafy: true,  aniso: 4, lod: 1.0, fig: [110, 520], solid: .7, layer: 256 },
  high:   { name: 'high',   dpr: 2, near3d: [44, 1500, 9], houses: 30000, trees: 24000, mirrorHouses: 0, mirrorTrees: 0, leafy: true,  aniso: 8, lod: .5, fig: [520, 1900], solid: 2.6, layer: 512 },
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

export async function createLiberty(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, record = false, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext();
  const etc = compressed && T.name !== 'high' && !!gl.getExtension('WEBGL_compressed_texture_etc');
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
    const t = layers > 1 ? new THREE.CompressedArrayTexture(m, w, h, layers, n === 'leaf' || n === 'matmap' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType) : new THREE.CompressedTexture(m, w, h, n === 'plants' || n === 'matmap' ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format, THREE.UnsignedByteType);
    return setup(t, o);
  };
  const layersFromStrip = async (name = 'layers', s = stage === 'first/' ? Math.min(256, T.layer) : T.layer, repeat = true, cut = false, cols = 1, count = 0) => {
    const r = await (await get(stage + name + '.webp')).blob(), b = await createImageBitmap(r, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), w = b.width / cols, n = count || b.height / w / (cut ? 2 : 1), rows = b.height / w, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d', { willReadFrequently: true }), a = new Uint8Array(s * s * 4 * n);
    for (let i = 0; i < n; i++) { x.setTransform(1, 0, 0, -1, 0, s); x.drawImage(b, Math.floor(i / rows) * w * (cols > 1 ? 1 : 0), (cols > 1 ? i % rows : i) * w, w, w, 0, 0, s, s); a.set(x.getImageData(0, 0, s, s).data, i * s * s * 4); if (cut) { x.drawImage(b, 0, (i + n) * w, w, w, 0, 0, s, s); const q = x.getImageData(0, 0, s, s).data; for (let k = 0; k < s * s; k++) a[(i * s * s + k) * 4 + 3] = q[k * 4]; } await breathe(); }
    const t = new THREE.DataArrayTexture(a, s, s, n); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpuBytes += a.length * 1.333; return setup(t, { repeat });
  };
  const small = (w, h) => stage === 'first/' ? {} : T.name === 'high' ? {} : { w, h };       // only used by a phone that cannot read ETC2
  // The ground's mask is four unrelated things in one. Where the chip packs it tightly, that is in two pictures, and this is the second.
  const HALF = { uMatB: { value: null }, uPair: { value: 0 } }, halved = t => { t.userData.split = second => { HALF.uMatB.value = second; HALF.uPair.value = 1; }; return t; };
  const some = (n, o) => etc ? etcPic(n, o) : pic(n, o);
  const metaP = get('meta.json').then(r => r.json());
  let [meta, blob, far, layers, ripple, cloud, shadeT, plants, matmap, lady] = await Promise.all([
    metaP, get('first/city.pack').then(gunzip), some('far'), etc ? etcPic('layers', { repeat: true }) : metaP.then(m => layersFromStrip('layers', undefined, true, false, 2, m.nl)), pic('ripple', { repeat: true }), some('sky', { repeat: true, ...small(2048, 512) }), some('shade'), some('plants', { aniso: 2, ...small(1536, 1536) }), (etc ? etcPic('matmap') : layersFromStrip('matmap', T.name === 'high' ? 1536 : 1024, false, true)).then(halved), some('lady', small(1024, 1024))]);
  signal?.throwIfAborted();
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n);
  const az = 160 * Math.PI / 180, el = 45 * Math.PI / 180, U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.cos(az) * Math.cos(el), Math.sin(el)) }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: new THREE.Vector3(1.24, 1.141, .992) }, uKL: { value: new THREE.Vector3(.275, .369, .523) } };
  // One-pixel black stand-ins until night is asked for, so daytime downloads and stores nothing extra.
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true; const darkA = new THREE.DataArrayTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, 1); darkA.needsUpdate = true;
  U.uGlow = { value: dark }; U.uShade = { value: shadeT }; const uWin = { value: darkA }, col = a => new THREE.Vector3(...a), K = meta.L;
  // The colours New York is built in: red brick, brown brick, buff, limestone, sandstone, concrete grey, white brick, dark.
  const TINT = [[.52, .235, .175], [.40, .27, .205], [.78, .66, .48], [.86, .79, .66], [.66, .53, .40], [.74, .74, .73], [.98, .97, .93], [.34, .33, .33]].map(col), uTint = { value: TINT };
  const uMean = { value: [.17, .19, .36, .22, .15, .17, .24, .27, .52, .70, .60, .74, .06, .16, 0, 0] }, uRoof = { value: [col(meta.mean[K.flat]), col(meta.mean[K.tile])] };
  // material: picture, repeats a metre across and up, polish; then its colour
  const MA = { 2: [K.ashlar, 1/3.9, 1/3.2, 0, 1.30, 1.25, 1.13], 3: [K.rough, 1/1.95, 1/2.3, 0, 1.36, 1.30, 1.18], 4: [K.fort, 1/2.9, 1/2.4, 0, 1.95, 1.86, 1.72], 5: [K.paving, 1/5.6, 1/4.7, 0, .84, .82, .78], 6: [-1, 0, 0, .3, .16, .17, .175], 7: [K.seam, .33, .33, .05, .95, .95, .95], 8: [13, 1, 1, 0, 1, 1, 1], 9: [K.tile, .36, .36, 0, .50, .98, 1.2], 10: [K.flat, 1/13, 1/13, 0, .8, .8, .8], 11: [-1, 0, 0, 1.1, .045, .06, .07], 12: [-1, 0, 0, .03, .60, .60, .585], 13: [K.grass, .19, .17, 0, .95, .93, .92], 14: [K.brickpave, 1/2.3, 1/3.6, 0, .8, .8, .8], 15: [K.ashlar, .25, .3, 0, 1.25, 1.21, 1.12], 16: [K.wood, .4, .15, 0, .8, .8, .8], 17: [K.ashlar, .25, .3, 0, .8, .74, .64], 18: [-1, 0, 0, .18, .115, .062, .045], 19: [K.asphalt, .27, .27, 0, .6, .61, .64], 20: [K.ashlar, .25, .3, 0, 1.08, 1.04, .97], 21: [K.seam, .33, .33, .05, 1.35, 1.5, 1.45], 22: [K.grit, .2, .2, 0, 1.75, 1.7, 1.6], 23: [-1, 0, 0, 0, .8, .8, .7], 24: [-1, 0, 0, 0, .55, .03, .045], 25: [-1, 0, 0, 0, .03, .05, .20], 26: [K.grit, .3, .3, 0, 2.5, 2.35, 2.1], 27: [-1, 0, 0, .8, .20, .27, .27], 28: [K.stripe, .208, .208, 0, 1, 1, 1], 29: [K.panes, .33, .33, .55, 1, 1, 1], 31: [K.brickwall, .42, .42, 0, 1, 1, 1], 30: [K.rock, 1/9.5, 1/5.2, 0, .8, .78, .74] };
  const uMa = { value: Array.from({ length: 42 }, (_, i) => new THREE.Vector4(...(MA[i] ?? [-1, 0, 0, 0]).slice(0, 4))) }, uMc = { value: Array.from({ length: 42 }, (_, i) => col((MA[i] ?? [0, 0, 0, 0, .5, .5, .5]).slice(4))) };
  const group = new THREE.Group(); group.name = 'Liberty'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mat = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o });
  // The reflection is the same geometry drawn once more, upside down. No second render target, no extra memory.
  const both = (make, ord) => [1, -1].map(s => { const m = make(s); m.uniforms.uFlip = { value: s }; if (s < 0 && m.side === THREE.FrontSide) m.side = THREE.BackSide; m.userData.order = s < 0 ? ord - 20 : ord; return m; });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; if (/mirror/.test(name) && !/lamps/.test(name)) { o.visible = false; return o; } root.add(o); return o; }; // choppy water shows no mirror image, only lamp streaks at night
  const geoBytes = () => { let b = 0; const s = new Set(); root.traverse(o => { if (!o.geometry) return; const g = o.geometry; for (const a of [g.index, ...Object.values(g.attributes)]) { const d = a && (a.isInterleavedBufferAttribute ? a.data : a); if (d && !s.has(d)) { s.add(d); b += d.array.byteLength; } } }); return b; };

  // --- monument, islands, landmark towers, and the figure at three levels of detail
  const chunks = [], ANG = { mon: -.9625, lib: .62, ell: -.7546, city: 0, rock: .4, rock2: .4 };
  for (const c of meta.solid) { const n = c.n, src = blob.subarray(c.v, c.v + n * 20), a = new Int16Array(n * 4), b = new Uint8Array(n * 12), aB = new Uint8Array(a.buffer); for (let i = 0; i < n; i++) { aB.set(src.subarray(i * 20, i * 20 + 8), i * 8); b.set(src.subarray(i * 20 + 8, i * 20 + 20), i * 12); }
    const ib = new THREE.InterleavedBuffer(a, 4), jb = new THREE.InterleavedBuffer(b, 12), A = { position: new THREE.InterleavedBufferAttribute(ib, 3, 0, true), aM: new THREE.InterleavedBufferAttribute(ib, 1, 3), aL: new THREE.InterleavedBufferAttribute(jb, 4, 0, true), aN: new THREE.InterleavedBufferAttribute(jb, 4, 4, true), aG: new THREE.InterleavedBufferAttribute(jb, 4, 8, true) }, ix = new THREE.BufferAttribute(view(c.big ? Uint32Array : Uint16Array, c.i, c.k).slice(), 1), sph = new THREE.Sphere(col(c.mid), c.s * 1.75);
    let top = c.k; if (c.name === 'lib') { top = c.cut[0]; const I = ix.array; for (let i = top; i < c.k; i += 3) if (a[I[i] * 4 + 2] / 32767 * c.s + c.mid[2] < 30) { I[top++] = I[i]; I[top++] = I[i + 1]; I[top++] = I[i + 2]; } } // the stiff flag in the model gives way to the waving one below
    const G_ = [top, ...c.cut].map(k => { const g = new THREE.BufferGeometry(); for (const q in A) g.setAttribute(q, A[q]); g.setIndex(ix); g.setDrawRange(0, k); g.boundingSphere = sph; return g; }), u = { uLay: { value: layers }, uWin, uMa, uMc, uTint, uMean, uAng: { value: ANG[c.name] ?? 0 }, uMid: { value: col(c.mid) }, uSc: { value: c.s } };
    const m = both(() => mat(G.solidV, G.solidF, u, c.name === 'city' ? { side: THREE.DoubleSide } : {}), 0), o = m.map((q, k) => { const w = put(k ? G_[G_.length - 1] : G_[0], q, q.userData.order, c.name + (k ? ' mirror' : '')); w.frustumCulled = true; return w; }); chunks.push({ c, G: G_, o: o[0], mir: o[1] }); }
  // --- the flag on Liberty Island: a sheet of cloth moved by the graphics chip, drawn from any distance
  { const g = new THREE.PlaneGeometry(1, 1, 40, 10); g.deleteAttribute('normal'); g.deleteAttribute('uv'); put(g, mat(G.flagV, G.flagF, {}, { side: THREE.DoubleSide }), 0, 'flag'); }
  // --- the Statue herself: one mesh, one picture, shorter index lists from further off
  const uNight = { value: dark }, fig = { cut: [0], n: meta.lady.k };
  { const L = meta.lady, n = L.n, p = new Int16Array(n * 4), u = new Uint16Array(n * 2), q = new Int8Array(n * 4), s = blob.subarray(L.v, L.v + n * 16), pb = new Uint8Array(p.buffer), ub = new Uint8Array(u.buffer), qb = new Uint8Array(q.buffer); for (let i = 0; i < n; i++) { pb.set(s.subarray(i * 16, i * 16 + 8), i * 8); ub.set(s.subarray(i * 16 + 8, i * 16 + 12), i * 4); qb.set(s.subarray(i * 16 + 12, i * 16 + 16), i * 4); }
    for (const k of L.k) fig.cut.push(fig.cut.at(-1) + k); const A = { position: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(p, 4), 3, 0, true), aU: new THREE.BufferAttribute(u, 2, true), aN: new THREE.BufferAttribute(q, 4, true) }, ix = new THREE.BufferAttribute(view(Uint16Array, L.i, fig.cut[3]).slice(), 1);
    [fig.g, fig.m] = [0, 1].map(() => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(col(L.mid), L.s * 1.3); return g; }); fig.m.setDrawRange(fig.cut[2], fig.n[2]);
    both(() => mat(G.ladyV, G.ladyF, { uDay: { value: lady }, uNight, uMid: { value: col(L.mid) }, uSc: { value: L.s } }), 0).forEach((m, k) => { put(k ? fig.m : fig.g, m, m.userData.order, k ? 'statue mirror' : 'statue').frustumCulled = true; }); }
  const inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.instanceCount = n; return q; };
  { const w = view(Float32Array, meta.wires.o, meta.wires.n * 9), n = meta.wires.n, A = new Float32Array(n * 4), Bb = new Float32Array(n * 4), C = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); Bb.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(meta.sw[w[i * 9 + 8]], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
    const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
    both(() => mat(G.wireV, G.wireF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0).forEach((m, k) => { if (!k || T.name === 'high') put(g, m, k ? 40 : 60, k ? 'cables mirror' : 'cables'); }); }
  // --- ground, sky, water
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(view(Float32Array, meta.land.v, meta.land.n * 3), 3)); g.setIndex(new THREE.BufferAttribute(view(meta.land.big ? Uint32Array : Uint16Array, meta.land.i, meta.land.k), 1)); put(g, mat(G.landV, G.landF, { uFar: { value: far }, uMat: { value: matmap }, ...HALF, uLay: { value: layers }, uRoof, uReg: { value: meta.reg.map(r => new THREE.Vector4(...r)) } }, { defines: T.name === 'high' ? { RICH: 1 } : {}, side: THREE.DoubleSide }), 10, 'land'); }
  const inv = { value: new THREE.Matrix4() };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); put(g, mat(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky'); }
  { const g = new THREE.BufferGeometry(), r = 16000; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-r, -r, 0, r, -r, 0, r, r, 0, -r, r, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    put(g, mat(G.landV, G.waterF, { uRip: { value: ripple }, uCloud: { value: cloud } }, { depthWrite: false }), 50, 'water'); }
  // --- the city, streamed: only what this view needs, never more than the budget
  const house = new THREE.BufferGeometry(); { const p = [], n = [], q = (a, b) => { p.push(...a); for (let i = 0; i < a.length / 3; i++) n.push(...b); };
    for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z], A = c(-1, 0), Bq = c(1, 0), C = c(1, 1), D = c(-1, 1); q([...A, ...Bq, ...C, ...A, ...C, ...D], [nx, ny, 0]); }
    const e = (x, y) => [x, y, 2], r = x => [x, 0, 3]; q([...e(-1, -1), ...e(1, -1), ...r(1), ...e(-1, -1), ...r(1), ...r(-1)], [0, -1, 1]); q([...e(1, 1), ...e(-1, 1), ...r(-1), ...e(1, 1), ...r(-1), ...r(1)], [0, 1, 1]); q([...e(1, -1), ...e(1, 1), ...r(1)], [1, 0, 1]); q([...e(-1, 1), ...e(-1, -1), ...r(-1)], [-1, 0, 1]);
    house.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); house.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(n), 3)); }
  const card = new THREE.BufferGeometry(); { const k = .56, p = [[-k, -1], [k, -1], [1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k]]; card.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flatMap(q => [...q, 0])), 3)); card.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); }
  const S = [], uNearK = { value: 0 };
  const stream = (key, geo, words, cap, v, f, u, mirror, opt = {}) => {
    const M = meta[key], src = view(Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(buf, 4, 0)); if (words > 4) g.setAttribute('iS', new THREE.InterleavedBufferAttribute(buf, 4, 4));
    const m = both(() => mat(v, f, u, opt), 0), mesh = put(g, m[0], 5, key), g2 = inst(geo, 0); for (const k in g.attributes) g2.setAttribute(k, g.attributes[k]); const mm = mirror ? put(g2, m[1], -10, key + ' mirror') : null;
    S.push({ M, src, buf, g, g2, mm, words, cap: Math.min(cap, M.n), mirror, k: key === 'houses' ? 1 : .85 }); return mesh; };
  stream('houses', house, 8, T.houses, G.houseV, G.houseF, { uLay: { value: layers }, uMean, uWin, uTint, uRoof }, T.mirrorHouses, { side: THREE.DoubleSide });
  stream('trees', card, 4, T.trees, G.treeV, G.treeF, { uPl: { value: plants }, uSize: { value: meta.plants }, uNearK }, T.mirrorTrees, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, // soft edges must not make the canvas itself see-through
     ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) });
  // --- the plants beside you, in real 3D. Their files come after the page is up; until then the pictures stand in.
  const [NC, NQ, NK] = T.near3d, ts = view(Int16Array, meta.trees.o, meta.trees.n * 4), nId = new Uint32Array(NC + 1), nR = new Float32Array(NC + 1), nAt = new THREE.Vector3(1e9, 0, 0), kin = []; let ncap = NC, nGoal = 0, leafTex = null;
  const loadNear = async () => { const [j, tex] = await Promise.all([get('full/plants3d.json').then(r => r.json()), etc ? etcPic('leaf') : layersFromStrip('leaf', 256, false, true)]), b = atob(j.z), raw = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) raw[i] = b.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); leafTex = tex;
    j.sp.forEach((q, i) => { const n = Math.min(q.cards, q.quad ? NQ * 6 : q.cards), skip = NQ < 300 ? Math.floor((q.bark - q.trunk) / 6) * 3 : 0, ib = new THREE.InterleavedBuffer(new Int16Array(u.buffer, q.v, q.nv * 6), 6), lb = new Uint8Array(q.nv * 4); for (let k = 0; k < q.nv; k++) lb.set(u.subarray(q.v + k * 12 + 8, q.v + k * 12 + 12), k * 4);
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aL', new THREE.BufferAttribute(lb, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(u.buffer, q.i, q.bark + q.cards).slice(skip, q.bark + n), 1)); const at = new THREE.InstancedBufferAttribute(new Int16Array(NC * 4), 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', at); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
      const m = put(g, mat(G.nearV, G.nearF, { uLeaf: { value: tex }, uLay: { value: layers }, uNearK, uSp: { value: i }, uW: { value: q.w }, uCrown: { value: q.quad ? Math.sqrt(1500 / NQ) ** .72 : 1 }, uLm: { value: new THREE.Vector3(...q.k).multiplyScalar(1.18) } }, { side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 4, 'near plant ' + i); m.visible = false; m.updateMatrixWorld(true); kin.push({ g, m, at }); });
    renderer.initTexture(tex); nAt.set(1e9, 0, 0); };
  const beside = () => { // the closest plants for their size; if there are more than the cap, the switch-over distance shrinks instead
    nAt.copy(local); const M = meta.trees.t; let n = 0; for (let i = 0; i < M.length; i++) { const q = M[i]; if (Math.hypot(q[2] - local.x, q[3] - local.y) > q[4] + NK * 14) continue;
      for (let j = q[0], e = q[0] + q[1]; j < e; j++) { const o = j * 4, hz = ts[o + 2], h = (hz % 512) * .05, dx = ts[o] / 7 - local.x, dy = ts[o + 1] / 7 - local.y, dz = Math.floor(hz / 512) * .25 + h * .5 - local.z, r = Math.sqrt(dx * dx + dy * dy + dz * dz) / h; if (r > NK * 1.08 || (n > ncap && r >= nR[ncap])) continue; let k = Math.min(n, ncap); while (k > 0 && nR[k - 1] > r) { nR[k] = nR[k - 1]; nId[k] = nId[k - 1]; k--; } nR[k] = r; nId[k] = j; if (n <= ncap) n++; } }
    nGoal = n > ncap ? Math.min(NK, nR[ncap] * .96) : NK; const c = Math.min(n, ncap); for (const q of kin) q.g.instanceCount = 0;
    for (let i = 0; i < c; i++) { const o = nId[i] * 4, q = kin[Math.min(5, (ts[o + 3] & 65535) >> 12)], a = q.at.array, k = q.g.instanceCount++ * 4; a[k] = ts[o]; a[k + 1] = ts[o + 1]; a[k + 2] = ts[o + 2]; a[k + 3] = ts[o + 3]; }
    for (const q of kin) { q.m.visible = q.g.instanceCount > 0; q.at.needsUpdate = true; } };
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(); let lastT = -1;
  // Choosing what to draw. One stream per frame, no memory allocated, so turning the camera never causes a hitch.
  const MAXT = 700, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = Array.from({ length: MAXT }, (_, i) => i); let turn = 0, stale = 0;
  const pick = (cam, s) => {
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let k = 0;
    for (let i = 0; i < M.length && k < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 60) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 30) / l)) > half) continue; } tid[k] = i; dst[k++] = Math.max(1, l - q[4]); }
    for (let i = 0; i < k; i++) order[i] = i; for (let i = 1; i < k; i++) { const o = order[i], d = dst[o]; let j = i - 1; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    let th = T.lod * .0042 * vf / .47, tot = 0;
    for (let tries = 0; tries < 14; tries++) { tot = 0; for (let i = 0; i < k; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k * (dst[i] > 900 ? 1.35 : 1); let j = 0; while (j < 8 && e[j + 1] >= need) j++; const n = e[0] < need ? 0 : j === 8 ? q[1] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(n, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.22; }
    let o = 0; const out = s.buf.array, w = s.words, src = s.src; for (let i = 0; i < k; i++) { const c = order[i], q = M[tid[c]], n = Math.min(cnt[c], s.cap - o) * w; if (n <= 0) continue; const a = q[0] * w, b = o * w; for (let j = 0; j < n; j++) out[b + j] = src[a + j]; o += n / w; }
    if (record) s.used = Array.from({ length: k }, (_, c) => [tid[c], cnt[c]]); s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; s.g.instanceCount = o; if (s.mm) s.g2.instanceCount = Math.min(o, s.mirror);
  };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0, extras = [];
  const rest = () => new Promise(r => setTimeout(r, 34)); // two frames, so nothing heavy lands on top of something else heavy
  const loadNight = () => night ??= (async () => {
    const [j, gl_, wn, ln] = await Promise.all([fetch(base + 'full/night.json').then(r => r.json()), some('glow'), etc ? etcPic('windows', { repeat: true }) : layersFromStrip('windows', 256), some('ladynight', small(1024, 1024))]);
    const bin = atob(j.z), raw = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i); const u = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    for (const t of [gl_, wn, ln]) { await rest(); renderer.initTexture(t); }
    await rest();
    const n = j.sprites.n, sp = new Float32Array(u.buffer, 0, n * 8), A = new Float32Array(n * 4), Bb = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); Bb.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const lg = inst(q, n); lg.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); lg.setAttribute('iB', new THREE.InstancedBufferAttribute(Bb, 4));
    const add = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    both(() => mat(G.lampV, G.lampF, {}, add), 0).forEach((m, k) => extras.push(put(lg, m, k ? 51 : 62, k ? 'lamps mirror' : 'lamps')));
    for (const e of extras) { e.visible = false; e.updateMatrixWorld(true); } U.uGlow.value = gl_; uWin.value = wn; uNight.value = ln;
  })().catch(e => { night = null; throw e; });
  const SL = [new THREE.Vector3(1.24, 1.141, .992), new THREE.Vector3(.066, .084, .125)], KL = [new THREE.Vector3(.275, .369, .523), new THREE.Vector3(.036, .043, .062)];
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(SL[0], SL[1], n); U.uKL.value.lerpVectors(KL[0], KL[1], n); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the rest of the city, sharper surfaces, 3D plants
  const swap = (was, now) => { root.traverse(o => { for (const u of Object.values(o.material?.uniforms ?? {})) if (u.value === was) u.value = now; }); was.dispose(); return now; };
  const refine = async (quiet = async () => {}) => {
    stage = 'full/'; const u = await gunzip(await get('full/city.pack')); await quiet(); new Uint8Array(blob.buffer, blob.byteOffset, blob.length).set(u); nAt.set(1e9, 0, 0); stale = S.length;
    const next = async (was, load) => { const t = await load(); await quiet(); signal?.throwIfAborted(); renderer.initTexture(t); await new Promise(r => setTimeout(r, 60)); await quiet(); return swap(was, t); }; // one at a time, with a rest between uploads
    lady = await next(lady, () => some('lady', small(1024, 1024))); layers = await next(layers, () => etc ? etcPic('layers', { repeat: true }) : layersFromStrip('layers', undefined, true, false, 2, meta.nl)); if (etc) matmap = await next(matmap, () => etcPic('matmap')); plants = await next(plants, () => some('plants', { aniso: 2, ...small(1536, 1536) })); far = await next(far, () => some('far')); cloud = await next(cloud, () => some('sky', { repeat: true, ...small(2048, 512) }));
    await quiet(); await loadNear();
  };
  const api = {
    group, tier: T, etc, meta, refine, /** With `record`: which houses and trees the last view drew, for opening-lists.json. */ get used() { return S.map(s => s.used); }, get gpuTextureBytes() { return gpuBytes; }, get geometryBytes() { return geoBytes(); }, sun: U.uSun.value.clone(),
    /** For a machine that is still slow at its lowest sharpness: fewer trees, twice at most. Never fewer buildings. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S.slice(1)) { s.cap = Math.max(20, Math.round(s.cap * .7)); if (s.mm) s.mirror = Math.round(s.mirror * .4); } ncap = Math.round(ncap * .6); nAt.set(1e9, 0, 0); stale = S.length; return true; }, eased: 0,
    /** Day or night. The first call for night downloads about a megabyte, then the light changes over two seconds. */
    nightFiles: [`${base}full/night.json`, ...['glow', 'windows', 'ladynight'].map(n => `${base}full/${n}.${etc ? 'pack' : 'webp'}`)], prepareNight: () => loadNight(),
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size);
      if (extras[1]) extras[1].visible = U.uN.value > .02 && local.z < 180; // from high up, small lamps are lost in the water anyway: they fade out on the way there
      inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      const dist = (c, k) => Math.max(0, Math.hypot(local.x - c.mid[0], local.y - c.mid[1], local.z - c.mid[2]) - c.s * k);
      for (const q of chunks) { const d = dist(q.c, .8) / T.solid; if (q.c.name.startsWith('rock')) q.o.visible = (Math.min(Math.hypot(local.x + 60, local.y - 60), Math.hypot(local.x - 300, local.y - 1060)) < 330 * T.solid) === (q.c.name === 'rock');  const n = q.G.length - 1; q.o.geometry = q.G[q.c.name === 'city' ? (T.name === 'low' && d > 900 ? 1 : 0) : d < 190 ? 0 : d < 620 ? Math.min(1, n) : n]; }
      { const d = Math.hypot(Math.hypot(local.x, local.y), Math.max(0, Math.abs(local.z - 70) - 22)), l = d < T.fig[0] ? 0 : d < T.fig[1] ? 1 : 2; fig.g.setDrawRange(fig.cut[l], fig.n[l]); }
      if (kin.length) { if (nAt.distanceToSquared(local) > 1.5) beside(); uNearK.value = nGoal < uNearK.value ? nGoal : Math.min(nGoal, uNearK.value + step * NK * .8); }
      if (lastT < 0) { for (const q of S) pick(cam, q); lastT = t; last.copy(local); ld.copy(dir); }
      else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; }
      else if (local.distanceToSquared(last) > 60 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; }
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [far, layers, ripple, cloud, shadeT, plants, matmap, lady, shadeT, uNight.value, dark, darkA, U.uGlow.value, uWin.value, leafTex ?? dark]) x.dispose(); },
  };
  return api;
}
