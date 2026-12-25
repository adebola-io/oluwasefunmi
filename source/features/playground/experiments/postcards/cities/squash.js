// Packs an ordinary picture into the blocks a graphics chip reads directly, on the chip itself, while the page loads.
// Desktops get S3TC and RGTC, phones get ETC2 and EAC. One small WebP serves both, and takes four to eight times less graphics memory.
import * as THREE from 'three';
import { readLater } from './readLater';
const VS = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }`;
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D t; uniform int lv, kind, stack; uniform ivec2 sz, cols; out uvec4 o;
// kind: 0 colour, 1 colour and alpha, 2 one channel, 3 first and second grey of a stack, 4 third and fourth.  stack: a sheet of four grey pictures read as four channels, one above the other (1) or two by two (2).
vec4 p[16];
uint c565(vec3 c){ uvec3 q=uvec3(clamp(c,0.,1.)*vec3(31.,63.,31.)+.5); return q.r<<11|q.g<<5|q.b; }
vec3 u565(uint c){ return vec3(float(c>>11),float(c>>5&63u),float(c&31u))/vec3(31.,63.,31.); }
uint swap(uint v){ return v<<24|(v>>8&255u)<<16|(v>>16&255u)<<8|v>>24; }
#ifdef ETC
const ivec2 TB[8]=ivec2[8](ivec2(2,8),ivec2(5,17),ivec2(9,29),ivec2(13,42),ivec2(18,60),ivec2(24,80),ivec2(33,106),ivec2(47,183));
const ivec4 EA[32]=ivec4[32](ivec4(-3,-6,-9,-15),ivec4(2,5,8,14),ivec4(-3,-7,-10,-13),ivec4(2,6,9,12),ivec4(-2,-5,-8,-13),ivec4(1,4,7,12),ivec4(-2,-4,-6,-13),ivec4(1,3,5,12),ivec4(-3,-6,-8,-12),ivec4(2,5,7,11),ivec4(-3,-7,-9,-11),ivec4(2,6,8,10),ivec4(-4,-7,-8,-11),ivec4(3,6,7,10),ivec4(-3,-5,-8,-11),ivec4(2,4,7,10),ivec4(-2,-6,-8,-10),ivec4(1,5,7,9),ivec4(-2,-5,-8,-10),ivec4(1,4,7,9),ivec4(-2,-4,-8,-10),ivec4(1,3,7,9),ivec4(-2,-5,-7,-10),ivec4(1,4,6,9),ivec4(-3,-4,-7,-10),ivec4(2,3,6,9),ivec4(-1,-2,-3,-10),ivec4(0,1,2,9),ivec4(-4,-6,-8,-9),ivec4(3,5,7,8),ivec4(-3,-5,-7,-9),ivec4(2,4,6,8));
uvec2 colour(){ float best=1e9; uvec2 r=uvec2(0u);
  for(int fl=0;fl<2;fl++){ vec3 a[2]; a[0]=vec3(0.); a[1]=vec3(0.); for(int i=0;i<16;i++){ int s=(fl==0?(i&3):(i>>2))>>1; a[s]+=p[i].rgb*255./8.; }
    ivec3 c0=ivec3(a[0]*31./255.+.5), c1=ivec3(a[1]*31./255.+.5), dl=c1-c0; bool df=all(greaterThanEqual(dl,ivec3(-4)))&&all(lessThanEqual(dl,ivec3(3))); vec3 b[2]; uint hi;
    if(df){ b[0]=vec3(c0<<3|c0>>2); b[1]=vec3(c1<<3|c1>>2); uvec3 u=uvec3(c0)<<3|(uvec3(dl)&7u); hi=u.r<<24|u.g<<16|u.b<<8|2u; }
    else { c0=ivec3(a[0]*15./255.+.5); c1=ivec3(a[1]*15./255.+.5); b[0]=vec3(c0*17); b[1]=vec3(c1*17); uvec3 u=uvec3(c0)<<4|uvec3(c1); hi=u.r<<24|u.g<<16|u.b<<8; }
    float er=0.; uint lo=0u;
    for(int s=0;s<2;s++){ float be=1e9; uint bt=0u, bl=0u;
      for(int k=0;k<8;k++){ float e=0.; uint l=0u; for(int i=0;i<16;i++){ if(((fl==0?(i&3):(i>>2))>>1)!=s) continue; vec3 q=p[i].rgb*255.; float m=dot(q-b[s],vec3(.3333)); float am=abs(m); int big=am>float(TB[k].x+TB[k].y)*.5?1:0; float v=float(big==1?TB[k].y:TB[k].x); if(m<0.) v=-v; vec3 d=clamp(b[s]+v,0.,255.)-q; e+=dot(d*d,vec3(.30,.55,.15)); int n=(i&3)*4+(i>>2); if(big==1) l|=1u<<uint(n); if(m<0.) l|=1u<<uint(n+16); }
        if(e<be){ be=e; bt=uint(k); bl=l; } }
      er+=be; lo|=bl; hi|=bt<<(s==0?5:2); }
    if(er<best){ best=er; r=uvec2(swap(hi|uint(fl)),swap(lo)); } } return r; }
uvec2 grey(int c){ float lo=255., hi=0.; for(int i=0;i<16;i++){ float v=p[i][c]*255.; lo=min(lo,v); hi=max(hi,v); } float best=1e9; uvec2 r=uvec2(0u);
  for(int k=0;k<16;k++){ ivec4 A=EA[k*2], B=EA[k*2+1]; for(int j=0;j<2;j++){ int mu=clamp(int(ceil((hi-lo)/float(B.w-A.w)))+j-1,1,15); int ba=clamp(int((hi+lo)*.5-float(B.w+A.w)*.5*float(mu)+.5),0,255); float e=0.; uint w1=0u, w0=0u;
    for(int i=0;i<16;i++){ float v=p[i][c]*255.; float bd=1e9; uint bi=0u; for(int n=0;n<8;n++){ int m=n<4?A[n]:B[n-4]; float d=abs(clamp(float(ba+m*mu),0.,255.)-v); if(d<bd){ bd=d; bi=uint(n); } } e+=bd*bd; int s=45-3*((i&3)*4+(i>>2)); if(s>=32) w1|=bi<<uint(s-32); else { w0|=bi<<uint(s); if(s>29) w1|=bi>>uint(32-s); } }
    if(e<best){ best=e; r=uvec2(swap(uint(ba)<<24|uint(mu)<<20|uint(k)<<16|w1),swap(w0)); } } } return r; }
#else
uvec2 colour(){ vec3 m=vec3(0.), lo=vec3(1.), hi=vec3(0.); for(int i=0;i<16;i++){ m+=p[i].rgb/16.; lo=min(lo,p[i].rgb); hi=max(hi,p[i].rgb); }
  vec3 v=hi-lo; for(int k=0;k<4;k++){ vec3 s=vec3(0.); for(int i=0;i<16;i++){ vec3 d=p[i].rgb-m; s+=d*dot(d,v); } float l=length(s); if(l<1e-9) break; v=s/l; }
  float n=1e9, x=-1e9; for(int i=0;i<16;i++){ float d=dot(p[i].rgb-m,v); n=min(n,d); x=max(x,d); } float g=(x-n)/32.; uint e0=c565(m+v*(x-g)), e1=c565(m+v*(n+g)); if(e0<e1){ uint s=e0; e0=e1; e1=s; }
  vec3 A=u565(e0), B=u565(e1), C=(2.*A+B)/3., D=(A+2.*B)/3.; uint ix=0u; if(e0!=e1) for(int i=0;i<16;i++){ vec3 q=p[i].rgb; vec4 d=vec4(dot(q-A,q-A),dot(q-B,q-B),dot(q-C,q-C),dot(q-D,q-D)); float z=min(min(d.x,d.y),min(d.z,d.w)); uint k=z==d.x?0u:z==d.y?1u:z==d.z?2u:3u; ix|=k<<uint(2*i); }
  return uvec2(e0|e1<<16,ix); }
uvec2 grey(int c){ float a0=0., a1=1.; for(int i=0;i<16;i++){ a0=max(a0,p[i][c]); a1=min(a1,p[i][c]); } uint h0=uint(a0*255.+.5), h1=uint(a1*255.+.5), w0=h0|h1<<8, w1=0u;
  if(h0>h1) for(int i=0;i<16;i++){ int k=int((p[i][c]-a1)/(a0-a1)*7.+.5); uint q=k==7?0u:k==0?1u:uint(8-k); int s=16+3*i; if(s<32) w0|=q<<uint(s); if(s>29&&s<32) w1|=q>>uint(32-s); if(s>=32) w1|=q<<uint(s-32); } return uvec2(w0,w1); }
#endif
void main(){ ivec2 f=ivec2(gl_FragCoord.xy), nb=(sz+3)/4; int layer=f.y/nb.y; ivec2 b=ivec2(f.x,f.y-layer*nb.y)*4, at=ivec2(layer%cols.x,layer/cols.x)*sz;
  for(int i=0;i<16;i++){ ivec2 q=min(b+ivec2(i&3,i>>2),sz-1); q=at+ivec2(q.x,sz.y-1-q.y); p[i]=stack>1?vec4(texelFetch(t,q+ivec2(sz.x,0),lv).r,texelFetch(t,q+ivec2(0,sz.y),lv).r,texelFetch(t,q+sz,lv).r,texelFetch(t,q,lv).r):stack>0?vec4(texelFetch(t,q+ivec2(0,sz.y),lv).r,texelFetch(t,q+ivec2(0,sz.y*2),lv).r,texelFetch(t,q+ivec2(0,sz.y*3),lv).r,texelFetch(t,q,lv).r):texelFetch(t,q,lv); }
  o=kind==3?uvec4(grey(3),grey(0)):kind==4?uvec4(grey(1),grey(2)):kind==2?uvec4(grey(0),0u,0u):kind==1?uvec4(grey(3),colour()):uvec4(colour(),0u,0u); }`;
let kits = {}, owner = null;
const kitFor = (gl, etc) => {
  if (owner !== gl) { kits = {}; owner = gl; } if (kits[etc]) return kits[etc];
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, etc ? FS.replace('300 es', '300 es\n#define ETC') : FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = n => gl.getUniformLocation(p, n); return kits[etc] = { p, vao: gl.createVertexArray(), lv: u('lv'), kind: u('kind'), stack: u('stack'), sz: u('sz'), cols: u('cols') };
};
/** Which block family this chip reads: 's3tc', 'etc' or null. */
export function family(gl) { if (gl.getExtension('WEBGL_compressed_texture_s3tc') && gl.getExtension('EXT_texture_compression_rgtc')) return 's3tc'; return gl.getExtension('WEBGL_compressed_texture_etc') ? 'etc' : null; }
/**
 * bitmap: top row first. kind: 'rgb', 'rgba', 'r', or 'rg' and 'ba' for the two halves of a stack. cols, rows, layers: a sheet of pictures that should become layers.
 * stack: four grey pictures one above the other, which become blue-of-nothing, that is alpha, red, green, blue in that order.
 */
export async function blocks(gl, bitmap, etc, { kind = 'rgb', cols = 1, rows = 1, layers = 1, mip = true, stack = false, quarters = null } = {}) {
  const k = kitFor(gl, etc), w0 = bitmap.width / cols, h0 = bitmap.height / rows / (stack ? 4 : 1), src = gl.createTexture(), tgt = gl.createTexture(), fb = gl.createFramebuffer(), n4 = kind === 'rgba' || kind === 'rg' || kind === 'ba' ? 4 : 2;
  for (const [a, v] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4], [gl.UNPACK_ROW_LENGTH, 0]]) gl.pixelStorei(a, v);
  gl.activeTexture(gl.TEXTURE0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindTexture(gl.TEXTURE_2D, src); 
  if (quarters) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w0 * 2, h0 * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); quarters.forEach((b, i) => gl.texSubImage2D(gl.TEXTURE_2D, 0, i % 2 * w0, (i >> 1) * h0, gl.RGBA, gl.UNSIGNED_BYTE, b)); }
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.NEAREST_MIPMAP_NEAREST : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tgt); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, Math.ceil(w0 / 4), Math.ceil(h0 / 4) * layers); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tgt, 0);
  gl.useProgram(k.p); gl.bindVertexArray(k.vao); for (const c of [gl.BLEND, gl.DEPTH_TEST, gl.CULL_FACE, gl.SCISSOR_TEST, gl.STENCIL_TEST, gl.SAMPLE_ALPHA_TO_COVERAGE]) gl.disable(c); gl.colorMask(true, true, true, true);
  gl.uniform1i(k.kind, { rgb: 0, rgba: 1, r: 2, rg: 3, ba: 4 }[kind]); gl.uniform1i(k.stack, quarters ? 2 : stack ? 1 : 0); gl.uniform2i(k.cols, cols, rows);
  const levels = []; let total = 0;
  for (let w = w0, h = h0; ; ) { const bw = Math.ceil(w / 4), bh = Math.ceil(h / 4) * layers; levels.push({ w, h, bw, bh, at: total }); total += bw * bh * 16; if (!mip || (w === 1 && h === 1)) break; const a = w >> 1, b = h >> 1; if (layers > 1 && (!a || !b)) break; w = Math.max(1, a); h = Math.max(1, b); }
  // Asked for all at once, and picked up when the chip is done: the page never stands still for it.
  const coming = readLater(gl, total, () => levels.forEach(({ w, h, bw, bh, at }, l) => { gl.viewport(0, 0, bw, bh); gl.uniform1i(k.lv, l); gl.uniform2i(k.sz, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, bw, bh, gl.RGBA_INTEGER, gl.UNSIGNED_INT, at); }));
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(src); gl.deleteTexture(tgt); gl.bindVertexArray(null);
  const all = await coming; let bytes = 0;
  const mips = levels.map(({ w, h, bw, bh, at }) => { const n = bw * bh; let data = all.subarray(at, at + n * 16); if (n4 === 2) { const raw = new Uint32Array(all.buffer, at, n * 4), out = new Uint32Array(n * 2); for (let j = 0; j < n; j++) { out[j * 2] = raw[j * 4]; out[j * 2 + 1] = raw[j * 4 + 1]; } data = new Uint8Array(out.buffer); } bytes += data.byteLength; return { data, width: w, height: h }; });
  return { mips, bytes, w: w0, h: h0 };
}
export async function squash(renderer, bitmap, fam, o = {}) {
  // Many phones take no picture over 4096 a side, and a stack of four can be taller. It would come out black, so its four go up two by two.
  const etc = fam === 'etc', gl = renderer.getContext(), h4 = bitmap.height / 4, isTall = o.stack && !(o.cols > 1) && bitmap.height > gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const quarters = isTall ? await Promise.all([0, 1, 2, 3].map(i => createImageBitmap(bitmap, 0, i * h4, bitmap.width, h4, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))) : null;
  const work = blocks(gl, bitmap, etc, { ...o, quarters }); renderer.resetState(); bitmap.close?.(); quarters?.forEach(b => b.close?.()); const { mips, bytes, w, h } = await work, kind = o.kind ?? 'rgb', L = o.layers ?? 1;
  const f = etc ? { rgb: THREE.RGB_ETC2_Format, rgba: THREE.RGBA_ETC2_EAC_Format, r: THREE.R11_EAC_Format, rg: THREE.RG11_EAC_Format, ba: THREE.RG11_EAC_Format }[kind] : { rgb: THREE.RGB_S3TC_DXT1_Format, rgba: THREE.RGBA_S3TC_DXT5_Format, r: THREE.RED_RGTC1_Format, rg: THREE.RED_GREEN_RGTC2_Format, ba: THREE.RED_GREEN_RGTC2_Format }[kind];
  return { texture: L > 1 ? new THREE.CompressedArrayTexture(mips, w, h, L, f, THREE.UnsignedByteType) : new THREE.CompressedTexture(mips, w, h, f, THREE.UnsignedByteType), bytes };
}
