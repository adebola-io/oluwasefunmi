// Cape Town Stadium and Green Point, from the sea to Table Mountain, for any Three.js scene.
//   const w = await createCapeTown(renderer, { base: '/cities/cape-town/' }); scene.add(w.group);
//   each frame: w.update(camera, seconds);
// The group is Y-up and in metres. Origin: beside the middle of the pitch, at sea level. East is +X, north is -Z.
import * as THREE from 'three';
import * as G from './glsl.js';
import { firelight } from '../firelight';
import { take as fetch } from '../early';
import { readLater } from '../readLater';

export const TIERS = {
  low:    { name: 'low',    dpr: 1.25, trees: 2600,  far: 2400,  leafy: false, aniso: 2, lod: 1.5, small: true },
  medium: { name: 'medium', dpr: 1.75, trees: 4600,  far: 4000,  leafy: true,  aniso: 4, lod: 1.0, small: true },
  high:   { name: 'high',   dpr: 1.5,   trees: 11000, far: 13000, leafy: true,  aniso: 8, lod: .45, small: false },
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
const gunzip = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
// Hands the page back to the browser between heavy steps, so a tilting card or a drawing ring never stutters while the city loads.
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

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

export async function createCapeTown(renderer, { base = './assets/', tier = detectTier(renderer.getContext()), compressed = true, signal, onProgress = () => {} } = {}) {
  const T = typeof tier === 'string' ? TIERS[tier] : tier, gl = renderer.getContext(), etc = compressed && !!gl.getExtension('WEBGL_compressed_texture_etc');
  // Mac browsers copy a mesh's whole list of triangles on every draw if a shader has flat values, unless told that the first corner decides them.
  // Here all three corners of a triangle agree, so it makes no difference to the picture.
  const corner = gl.getExtension('WEBGL_provoking_vertex'); corner?.provokingVertexWEBGL(corner.FIRST_VERTEX_CONVENTION_WEBGL);
  let stage = 'first/', got = 0, gpu = 0; const files = 14; // in the first pack
  const get = async n => { const r = await fetch(base + n, { signal }); if (!r.ok) throw new Error(n + ' ' + r.status); const b = new Uint8Array(await r.arrayBuffer()); onProgress(Math.min(1, ++got / files)); return b; };
  const meta = JSON.parse(new TextDecoder().decode(await get('meta.json')));
  // The numbers arrive as steps from the row before, low bytes first; add them up again.
  const unroll = (u, chunks, size) => { const out = new Uint8Array(size), o16 = new Uint16Array(out.buffer); let p = 0; for (const [o, n, w] of chunks) { const m = n / w, b = o >> 1; for (let k = 0; k < w; k++) { let v = 0; for (let i = 0, q = p + k * m, j = b + k; i < m; i++, q++, j += w) { const z = u[q] | u[q + n] << 8; v = (v + (z >>> 1 ^ -(z & 1))) & 65535; o16[j] = v; } } p += n * 2; } return out; };
  const setup = (t, { repeat = false, repeatX = false, mip = true, aniso = 16 } = {}) => { t.wrapS = repeat || repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.anisotropy = Math.min(T.aniso, aniso); t.needsUpdate = true; return t; };
  const bmp = async (n, w, h, flip = true, ext = 'webp') => createImageBitmap(new Blob([await get(stage + n + '.' + ext)], { type: 'image/' + ext }), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' } : {}) });
  const pic = async (n, o = {}) => { const b = await bmp(n, o.w, o.h, !o.asis, o.ext), t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = o.mip !== false; const c = o.one ? 1 : o.two ? 2 : 4; if (o.one) t.format = THREE.RedFormat; if (o.two) t.format = THREE.RGFormat; gpu += b.width * b.height * c * (o.mip === false ? 1 : 1.333); return setup(t, o); };
  // The light on the stadium: four grey pictures stacked (sun, sky, bounce, night), because colour compression would smear one small patch into its neighbours.
  const greys = b => { const q = T.small ? .5 : 1, w = b.width * q, h = b.height / 4 * q, c = document.createElement('canvas'); c.width = w; c.height = h * 4; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; for (let k = 0; k < 4; k++) x.drawImage(b, 0, k * b.height / 4, b.width, b.height / 4, 0, k * h, w, h); const a = new Uint8Array(w * h * 4).fill(255); for (let k = 0; k < 4; k++) { const d = x.getImageData(0, h * k, w, h).data; for (let i = 0; i < w * h; i++) a[i * 4 + k] = d[i * 4]; } const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.generateMipmaps = false; t.userData.exact = true; gpu += a.length; return setup(t, { mip: false, repeatX: true }); };
  const etcPic = async (n, o = {}) => {
    const u = await gunzip(await get(stage + n + '.pack')), d = new DataView(u.buffer, u.byteOffset), w = d.getUint32(0, true), h = d.getUint32(4, true), layers = d.getUint32(8, true), lv = d.getUint32(12, true); const h0 = 16 + lv * 4, k0 = o.alpha ? 16 : 8, n0 = (u.length - h0) / k0, q0 = new Uint8Array(n0 * k0); for (let j = 0; j < k0; j++) { if (j % 4 === 3) await breathe(); for (let i = 0, a = j, s = h0 + j * n0; i < n0; i++, a += k0) q0[a] = u[s + i]; } let p = 0; const m = [], f = o.alpha ? THREE.RGBA_ETC2_EAC_Format : THREE.RGB_ETC2_Format;
    for (let i = 0; i < lv; i++) { const s = d.getUint32(16 + i * 4, true); m.push({ data: q0.subarray(p, p + s), width: Math.max(1, w >> i), height: Math.max(1, h >> i) }); p += s; gpu += s; }
    return setup(layers > 1 ? new THREE.CompressedArrayTexture(m, w, h, layers, f, THREE.UnsignedByteType) : new THREE.CompressedTexture(m, w, h, f, THREE.UnsignedByteType), o);
  };
  // Pictures the graphics chip reads as they are, where it can: no decoding, an eighth of the memory. Elsewhere, plain ones.
  const rough = async (n, w, h, o) => { if (etc && !(o.tiles && T.name === 'high' && stage !== 'first/')) return etcPic(n, o); const b = await bmp(n, T.small && stage !== 'first/' ? w : 0, h, !o.tiles);
    if (o.tiles) { const s = b.width / o.tiles, k = o.tiles ** 2, f = gl.createFramebuffer(), t0 = gl.createTexture(), a = new Uint8Array(s * s * 4 * k); gl.bindTexture(gl.TEXTURE_2D, t0); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t0, 0); const coming = readLater(gl, a.length, () => { for (let i = 0; i < k; i++) gl.readPixels(i % o.tiles * s, (i / o.tiles | 0) * s, s, s, gl.RGBA, gl.UNSIGNED_BYTE, i * s * s * 4); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t0); renderer.resetState(); b.close(); const all = await coming; for (let i = 0; i < k; i++) { await breathe(); for (let y = 0; y < s; y++) a.set(all.subarray((i * s + y) * s * 4, (i * s + y + 1) * s * 4), (i * s + s - 1 - y) * s * 4); } const t = new THREE.DataArrayTexture(a, s, s, k); t.format = THREE.RGBAFormat; t.generateMipmaps = true; gpu += a.length * 1.333; return setup(t, o); }
    const t = new THREE.Texture(b); t.flipY = false; gpu += b.width * b.height * 5.333; return setup(t, o); };
  // The opening view comes first: the whole city, with pictures at half their size. `refine` brings them full size.
  const small = T.small, PICS = { mat: () => rough('mat', 1536, 1152, { alpha: true }), basePic: () => rough('base', 2048, 1536, {}), mid: () => rough('mid', 1536, 1032, {}), lay: () => rough('layers', 1024, 1024, { repeat: true, alpha: true, tiles: 4 }), plants: () => rough('plants', 1632, 1632, { aniso: 2, alpha: true }) }, live = {};
  const keepPic = n => PICS[n]().then(t => (live[n] = t));
  const [blob, light, shade, low, ripple, cloud, far, shore, mat, basePic, mid, lay, plants] = await Promise.all([get('first/scene.pack').then(gunzip).then(u => unroll(u, meta.chunks, meta.size)), bmp('light', 0, 0, false).then(greys), pic('shade', { mip: false, one: true, ...(small ? { w: 1536, h: 1152 } : {}) }), pic('low', { mip: false, one: true, ext: 'png' }), pic('ripple', { repeat: true }), pic('cloud', { mip: false, repeat: true, two: true }), rough('far', 1024, 1024, {}), rough('shore', 768, 768, {}), ...Object.keys(PICS).map(keepPic)]);
  signal?.throwIfAborted();
  const view = (C, o, n) => new C(blob.buffer, blob.byteOffset + o, n), rad = Math.PI / 180, [az, el] = meta.sun, sunv = new THREE.Vector3(Math.sin(az * rad) * Math.cos(el * rad), Math.cos(az * rad) * Math.cos(el * rad), Math.sin(el * rad));
  const dark = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); dark.needsUpdate = true;
  const DAY = [new THREE.Vector3(1.30, 1.10, .86), new THREE.Vector3(.290, .372, .490)], NITE = [new THREE.Vector3(.018, .024, .038), new THREE.Vector3(.022, .027, .044)];
  const U = { ...firelight, uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uSun: { value: sunv }, uRes: { value: new THREE.Vector2(1, 1) }, uN: { value: 0 }, uSL: { value: DAY[0].clone() }, uKL: { value: DAY[1].clone() }, uGlow: { value: dark }, uShade: { value: shade }, uLow: { value: low }, uMat: { value: mat } };
  const group = new THREE.Group(); group.name = 'Cape Town Stadium'; const root = new THREE.Group(); root.rotation.x = -Math.PI / 2; group.add(root);
  const mtl = (v, f, u = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: v, fragmentShader: f, uniforms: { ...U, ...u }, ...o });
  const put = (g, m, ord, name) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = ord; o.name = name; o.matrixAutoUpdate = false; root.add(o); return o; };
  const keep = { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }; // soft edges must not make the canvas itself see-through
  const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  const uLay = { value: lay }, uBase = { value: basePic }, uRip = { value: ripple }, inst = (g, n) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); q.instanceCount = n; return q; }, I = (b, n, o, norm = false) => new THREE.InterleavedBufferAttribute(b, n, o, norm);
  { // the stadium
    const h = meta.hero, w = view(Int16Array, h.v, h.n * 10), b8 = view(Int8Array, h.v, h.n * 20), P = new Int16Array(h.n * 4), N = new Int8Array(h.n * 4), UV = new Int16Array(h.n * 2), L = new Uint16Array(h.n * 2), g = new THREE.BufferGeometry();
    for (let i = 0; i < h.n; i++) { for (let k = 0; k < 3; k++) P[i * 4 + k] = w[i * 10 + k]; for (let k = 0; k < 4; k++) N[i * 4 + k] = b8[i * 20 + 8 + k]; for (let k = 0; k < 2; k++) { UV[i * 2 + k] = w[i * 10 + 6 + k]; L[i * 2 + k] = w[i * 10 + 8 + k]; } }
    const p4 = new THREE.BufferAttribute(P, 4); g.setAttribute('position', p4); g.setAttribute('aP', p4); g.setAttribute('aN', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aU', new THREE.BufferAttribute(UV, 2)); g.setAttribute('aL', new THREE.BufferAttribute(L, 2, true)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, h.i, h.k + h.k2), 1));
    const g2 = new THREE.BufferGeometry(); for (const n in g.attributes) g2.setAttribute(n, g.attributes[n]); g2.setIndex(g.index); g.setDrawRange(0, h.k); g2.setDrawRange(h.k, h.k2); const hu = { uLight: { value: light }, uLay };
    put(g, mtl(G.heroV, G.heroF, hu, { side: THREE.DoubleSide }), 0, 'stadium'); put(g2, mtl(G.heroV, G.heroF, hu, { side: THREE.DoubleSide, ...over, blendSrc: THREE.OneFactor }), 58, 'clear roof');
  }
  const chunks = [], pal = { value: meta.pal.map(a => new THREE.Vector3(...a.map(v => v ** 2.2))) }, wu = { uLay, uBase, uPal: pal }, wallM = mtl(G.wallV, G.wallF, wu, { side: THREE.DoubleSide, defines: small ? {} : { RICH: 1 } });
  for (const c of meta.near) { const g = new THREE.BufferGeometry(), b = new THREE.InterleavedBuffer(view(Int16Array, c.v, c.n * 6), 6); g.setAttribute('aP', I(b, 4, 0)); g.setAttribute('position', I(b, 3, 0)); g.setAttribute('aU', I(b, 2, 4)); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, c.i, c.k), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...c.mid), c.r); const o = put(g, wallM, 2, 'buildings'); o.frustumCulled = true; chunks.push(o); }
  { // steel and lamp posts
    const m = meta.wires, w = view(Float32Array, m.o, m.n * 9), A = new Float32Array(m.n * 4), B = new Float32Array(m.n * 4), C = new Uint8Array(m.n * 4); for (let i = 0; i < m.n; i++) { A.set(w.subarray(i * 9, i * 9 + 4), i * 4); B.set(w.subarray(i * 9 + 4, i * 9 + 8), i * 4); C.set(m.col[w[i * 9 + 8]], i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const g = inst(q, m.n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4, true));
    put(g, mtl(G.wireV, G.wireF, {}, { ...over, side: THREE.DoubleSide }), 56, 'steel'); }
  (small ? meta.landlite : meta.land).forEach((c, i) => { const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(view(Int16Array, c.v, c.n * 4), 4); g.setAttribute('aP', a); g.setAttribute('position', a); g.setIndex(new THREE.BufferAttribute(view(Uint16Array, c.i, c.k), 1)); if (!small) g.setAttribute('normal', slopes(a.array, g.index.array, 4, c.s[0], c.s[2]));
    const box = i === 1 ? [-4400, -5000, 8800, 5912.5] : [-16000, -20000, 32000, 32000]; put(g, mtl(G.landV, G.landF, { uScale: { value: new THREE.Vector3(...c.s) }, uLay, uBase, uHill: { value: i === 1 ? mid : far }, uBox: { value: new THREE.Vector4(...box) } }, { side: THREE.DoubleSide, defines: { ...(i ? {} : { NEAR: 1 }), ...(small ? {} : { RICH: 1 }) } }), 10 + i, 'land ' + i); });
  const inv = { value: new THREE.Matrix4() }, flat = (a, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (ix) g.setIndex(ix); return g; };
  put(flat(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])), mtl(G.skyV, G.skyF, { uCloud: { value: cloud }, uInv: inv }, { depthWrite: false }), 20, 'sky');
  { const r = 34000; put(flat(new Float32Array([-r, -r, 0, r, -r, 0, r, r, 0, -r, r, 0]), [0, 1, 2, 0, 2, 3]), mtl(G.flatV, G.waterF, { uRip, uShore: { value: shore } }), 14, 'sea'); }
  { const p = meta.pond; put(flat(view(Float32Array, p.v, p.n * 3), new THREE.BufferAttribute(view(Uint16Array, p.i, p.k), 1)), mtl(G.flatV, G.pondF, { uRip }, { side: THREE.DoubleSide }), 13, 'ponds'); }
  { const n = meta.paint.n, ix = new Uint32Array(n * 6); for (let i = 0; i < n; i++) ix.set([0, 1, 2, 0, 2, 3].map(k => i * 4 + k), i * 6); put(flat(view(Float32Array, meta.paint.o, n * 12), new THREE.BufferAttribute(ix, 1)), mtl(G.paintV, G.paintF, {}, { ...over, side: THREE.DoubleSide }), 22, 'lane lines'); }
  // --- distant buildings and all the trees, streamed: only what this view needs, never more than the budget
  const house = new THREE.BufferGeometry(); { const p = []; for (const [nx, ny] of [[1, 0], [0, 1]]) { const t = [-ny, nx], c = (s, z) => [nx + t[0] * s, ny + t[1] * s, z]; p.push(...c(-1, 0), ...c(1, 0), ...c(1, 1), ...c(-1, 0), ...c(1, 1), ...c(-1, 1)); }
    for (const y of [-1, 1]) p.push(-1, y, 1, 1, y, 1, 1, 0, 2, -1, y, 1, 1, 0, 2, -1, 0, 2); for (const x of [-1, 1]) p.push(x, -1, 1, x, 1, 1, x, 0, 2); house.setAttribute('position', new THREE.BufferAttribute(new Int8Array(p), 3)); }
  const card = new THREE.BufferGeometry(); { const q = small ? 1 : .56; card.setAttribute('position', new THREE.BufferAttribute(new Float32Array([[-q, -1], [q, -1], [1, -q], [1, q], [q, 1], [-q, 1], [-1, q], [-1, -q]].flatMap(a => [...a, 0])), 3)); card.setIndex(small ? [0, 1, 4, 0, 4, 5] : [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]); }
  const S = [], stream = (key, geo, words, cap, v, f, u, names, opt) => { const M = meta[key], src = view(Int16Array, M.o, M.n * words), buf = new THREE.InstancedInterleavedBuffer(new Int16Array(Math.min(cap, M.n) * words), words); buf.setUsage(THREE.DynamicDrawUsage); const g = inst(geo, 0); let o = 0; for (const [n, k] of names) { g.setAttribute(n, I(buf, k, o)); o += k; } put(g, mtl(v, f, u, opt), 4, key); S.push({ M, src, buf, g, words, cap: Math.min(cap, M.n), k: key === 'far' ? 1 : 1.1 }); };
  stream('far', house, 10, T.far, G.farV, G.wallF, wu, [['iP', 4], ['iS', 4], ['iR', 2]], { side: THREE.DoubleSide });
  stream('trees', card, 6, T.trees, G.treeV, G.treeF, { uPl: { value: plants }, uSize: { value: meta.plants }, uNearK: { value: 0 } }, [['iP', 4], ['iQ', 2]], { side: THREE.DoubleSide, ...keep, ...(T.leafy ? { defines: { LEAFY: 1 } } : {}) });
  root.updateMatrixWorld(true);
  const local = new THREE.Vector3(), last = new THREE.Vector3(1e9, 0, 0), ld = new THREE.Vector3(), dir = new THREE.Vector3(), rootInv = new THREE.Matrix4(), size = new THREE.Vector2(), MAXT = 1600, tid = new Uint16Array(MAXT), dst = new Float32Array(MAXT), cnt = new Uint32Array(MAXT), order = new Uint16Array(MAXT); let turn = 0, stale = 0, first = true;
  const pick = (cam, s) => { // choosing what to draw: nearest and biggest first, no memory allocated
    const vf = Math.tan(cam.fov * Math.PI / 360), half = Math.atan(vf * Math.max(1, cam.aspect)) * 1.25 + .20, M = s.M.t; let n = 0;
    for (let i = 0; i < M.length && n < MAXT; i++) { const q = M[i], dx = q[2] - local.x, dy = q[3] - local.y, dz = local.z, d2 = Math.hypot(dx, dy), l = Math.hypot(d2, dz) || 1; if (d2 > q[4] + 60) { const c = (dx * dir.x + dy * dir.y - dz * dir.z) / l; if (Math.acos(Math.min(1, Math.max(-1, c))) - Math.asin(Math.min(1, (q[4] + 60) / l)) > half) continue; } const d = Math.max(1, l - q[4]); let j = n - 1; tid[n] = i; dst[n] = d; while (j >= 0 && dst[order[j]] > d) { order[j + 1] = order[j]; j--; } order[j + 1] = n++; }
    let th = T.lod * .0036 * vf / .47; for (let t = 0; t < 16; t++) { let tot = 0; for (let i = 0; i < n; i++) { const q = M[tid[i]], e = q[5], need = th * dst[i] * s.k; let j = 0; while (j < 8 && e[j + 1] >= need) j++; const c = e[0] < need ? 0 : j === 8 ? q[1] : Math.max(1, Math.round((j + (e[j] - need) / Math.max(.01, e[j] - e[j + 1])) / 8 * q[1])); cnt[i] = Math.min(c, q[1]); tot += cnt[i]; } if (tot <= s.cap) break; th *= 1.2; }
    let o = 0; const out = s.buf.array, w = s.words; for (let i = 0; i < n; i++) { const c = order[i], q = M[tid[c]], m = Math.min(cnt[c], s.cap - o) * w; if (m <= 0) continue; const a = q[0] * w, b = o * w; for (let j = 0; j < m; j++) out[b + j] = s.src[a + j]; o += m / w; }
    s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, o * w); s.buf.needsUpdate = true; s.g.instanceCount = o; };
  // --- night: fetched the first time it is wanted
  let night = null, want = 0; const extras = [];
  const loadNight = () => night ??= (async () => { const was = stage; stage = 'full/'; const wait = pic('glow', { mip: false, two: true, ...(small ? { w: 512, h: 384 } : {}) }); stage = was; const gw = await wait; U.uGlow.value = gw;
    const n = meta.lamps.n, sp = view(Float32Array, meta.lamps.o, n * 8), A = new Float32Array(n * 4), B = new Float32Array(n * 4); for (let i = 0; i < n; i++) { A.set(sp.subarray(i * 8, i * 8 + 4), i * 4); B.set(sp.subarray(i * 8 + 4, i * 8 + 8), i * 4); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1.7321, -1, 0, 1.7321, -1, 0, 0, 2, 0]), 3)); q.setIndex([0, 1, 2]); const g = inst(q, n); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
    const o = put(g, mtl(G.lampV, G.lampF, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), 62, 'lamps'); o.visible = false; o.updateMatrixWorld(true); extras.push(o); renderer.initTexture(gw); })().catch(e => { night = null; throw e; });
  const dusk = n => { U.uN.value = n; U.uSL.value.lerpVectors(DAY[0], NITE[0], n); U.uKL.value.lerpVectors(DAY[1], NITE[1], n); for (const e of extras) e.visible = n > .02; };
  // --- everything the opening view could do without: the same pictures at full size, one at a time with a rest between
  const refine = async (quiet = async () => {}) => {
    stage = 'full/'; for (const n of Object.keys(PICS)) { const was = live[n], now = await PICS[n](); await quiet(); signal?.throwIfAborted(); renderer.initTexture(now); await new Promise(r => setTimeout(r, 60)); await quiet(); for (const u of [U, ...root.children.map(o => o.material.uniforms)]) for (const v of Object.values(u)) if (v.value === was) v.value = now; live[n] = now; was.dispose(); }
  };
  const api = { group, tier: T, etc, meta, refine, nightFiles: [`${base}full/glow.webp`], prepareNight: () => loadNight(), get gpuTextureBytes() { return gpu; }, get geometryBytes() { return blob.byteLength; }, eased: 0,
    /** For a machine that is still slow at its lowest sharpness: draw less, in steps. Returns false when there is nothing left to give. */
    ease() { if (api.eased >= 2) return false; api.eased++; for (const s of S) if (s.k > 1) s.cap = Math.max(20, Math.round(s.cap * .62)); stale = S.length; return true; },
    async setNight(on, instant = false) { if (on) await loadNight(); want = on ? 1 : 0; if (instant) dusk(want); }, get night() { return want === 1; },
    update(cam, t) {
      cam.updateMatrixWorld(); root.updateWorldMatrix(true, false); rootInv.copy(root.matrixWorld).invert(); local.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(rootInv); cam.getWorldDirection(dir).transformDirection(rootInv); U.uCam.value.copy(local); const step = Math.min(.1, Math.max(0, t - (api.last ?? t))); api.last = t; if (U.uN.value !== want) dusk(Math.abs(want - U.uN.value) < .012 ? want : U.uN.value + Math.sign(want - U.uN.value) * Math.max(step, .008) * .5); U.uTime.value = t % 7200; renderer.getDrawingBufferSize(size); U.uRes.value.copy(size); inv.value.multiplyMatrices(rootInv, cam.matrixWorld).multiply(cam.projectionMatrixInverse);
      if (first) { for (const q of S) pick(cam, q); first = false; last.copy(local); ld.copy(dir); } else if (stale > 0) { pick(cam, S[turn++ % S.length]); stale--; } else if (local.distanceToSquared(last) > 60 || dir.dot(ld) < .9985) { last.copy(local); ld.copy(dir); stale = S.length; } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); for (const x of [...Object.values(live), light, shade, low, far, shore, ripple, cloud, dark, U.uGlow.value]) x.dispose(); } };
  return api;
}
