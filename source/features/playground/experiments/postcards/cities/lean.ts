import * as THREE from "three";

// Makes a city's pictures as small as the graphics chip allows, and keeps
// nothing twice. It works for every city, on pictures already on the chip.

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
  gl_Position = vec4(p, 0., 1.);
}`;

// BC7, mode 6: the sixteen colours of a block become sixteen steps along one
// line. The line starts along their widest spread and is then fitted to them.
const LINES = `
const float W[16] = float[16](0., 4., 9., 13., 17., 21., 26., 30., 34., 38.,
  43., 47., 51., 55., 60., 64.);
uvec4 nearest(vec4 c, bool solid, out uint low) {
  vec4 v = clamp(c, 0., 255.);
  uvec4 even = uvec4(clamp(floor(v * .5 + .5), 0., 127.));
  uvec4 odd = uvec4(clamp(floor((v - 1.) * .5 + .5), 0., 127.));
  vec4 e = vec4(even * 2u) - v, f = vec4(odd * 2u + 1u) - v;
  low = solid || dot(f, f) < dot(e, e) ? 1u : 0u;
  return low == 1u ? odd : even;
}
int stepAt(float s) {
  int k = int(clamp(s * 15. + .5, 0., 15.));
  float w = s * 64., d = abs(W[k] - w);
  if (k > 0 && abs(W[k - 1] - w) < d) return k - 1;
  if (k < 15 && abs(W[k + 1] - w) < d) return k + 1;
  return k;
}
uvec4 pack() {
  vec4 mean = vec4(0.), lo = vec4(255.), hi = vec4(0.);
  for (int i = 0; i < 16; i++) {
    mean += p[i] / 16.; lo = min(lo, p[i]); hi = max(hi, p[i]);
  }
  bool solid = lo.a > 254.5;
  mat4 C = mat4(0.);
  for (int i = 0; i < 16; i++) { vec4 d = p[i] - mean; C += outerProduct(d, d); }
  int widest = 0;
  for (int j = 1; j < 4; j++) if (C[j][j] > C[widest][widest]) widest = j;
  vec4 v = C[widest];
  for (int k = 0; k < 8; k++) {
    vec4 s = C * v; float l = length(s);
    if (l < 1e-6) break;
    v = s / l;
  }
  float from = 0., to = 0.;
  if (dot(v, v) > 1e-9) {
    v = normalize(v); from = 1e9; to = -1e9;
    for (int i = 0; i < 16; i++) {
      float d = dot(p[i] - mean, v); from = min(from, d); to = max(to, d);
    }
  }
  vec4 e0 = mean + v * from, e1 = mean + v * to;
  float best = 1e18;
  uvec4 A = uvec4(0u), B = uvec4(0u);
  uint la = 0u, lb = 0u;
  int ix[16];
  for (int turn = 0; turn < 4; turn++) {
    uint ka, kb;
    uvec4 a = nearest(e0, solid, ka), b = nearest(e1, solid, kb);
    vec4 fa = vec4(a * 2u + ka), fb = vec4(b * 2u + kb), d = fb - fa;
    float dd = dot(d, d), miss = 0., aa = 0., ab = 0., bb = 0.;
    vec4 ga = vec4(0.), gb = vec4(0.);
    int at[16];
    for (int i = 0; i < 16; i++) {
      int k = dd > 0. ? stepAt(clamp(dot(p[i] - fa, d) / dd, 0., 1.)) : 0;
      at[i] = k;
      float w = W[k];
      vec4 q = floor((fa * (64. - w) + fb * w + 32.) / 64.) - p[i];
      miss += dot(q, q);
      w /= 64.;
      float u = 1. - w;
      aa += u * u; ab += u * w; bb += w * w; ga += u * p[i]; gb += w * p[i];
    }
    if (miss < best) { best = miss; A = a; B = b; la = ka; lb = kb; ix = at; }
    float det = aa * bb - ab * ab;
    if (miss == 0. || abs(det) < 1e-4) break;
    e0 = (ga * bb - gb * ab) / det;
    e1 = (gb * aa - ga * ab) / det;
  }
  if (ix[0] > 7) {
    uvec4 s = A; A = B; B = s;
    uint l = la; la = lb; lb = l;
    for (int i = 0; i < 16; i++) ix[i] = 15 - ix[i];
  }
  uvec4 o = uvec4(
    64u | A.r << 7 | B.r << 14 | A.g << 21 | B.g << 28,
    B.g >> 4 | A.b << 3 | B.b << 10 | A.a << 17 | B.a << 24 | la << 31,
    lb | uint(ix[0]) << 1,
    0u);
  for (int i = 1; i < 8; i++) o.z |= uint(ix[i]) << uint(i * 4);
  for (int i = 8; i < 16; i++) o.w |= uint(ix[i]) << uint(i * 4 - 32);
  return o;
}`;

// Two values that have nothing to do with each other, each on a line of its own
// in eight steps between the lowest and the highest of its block.
const PAIRS = `
uniform int first;
uvec2 line(int c) {
  float hi = 0., lo = 255.;
  for (int i = 0; i < 16; i++) { hi = max(hi, p[i][c]); lo = min(lo, p[i][c]); }
  uvec2 o = uvec2(uint(hi) | uint(lo) << 8, 0u);
  if (hi == lo) return o;
  for (int i = 0; i < 16; i++) {
    int k = int((p[i][c] - lo) / (hi - lo) * 7. + .5), at = 16 + 3 * i;
    uint q = k == 7 ? 0u : k == 0 ? 1u : uint(8 - k);
    if (at < 32) o.x |= q << uint(at);
    if (at > 29 && at < 32) o.y |= q >> uint(32 - at);
    if (at >= 32) o.y |= q << uint(at - 32);
  }
  return o;
}
uvec4 pack() { return uvec4(line(first), line(first + 1)); }`;

const fragment = (layered: boolean, pairs: boolean) => `#version 300 es
precision highp float; precision highp int;
precision highp sampler2D; precision highp sampler2DArray;
uniform ${layered ? "sampler2DArray" : "sampler2D"} picture;
uniform int level, layer, top;
uniform ivec2 size;
out uvec4 blocks;
vec4 p[16];
${pairs ? PAIRS : LINES}
void main() {
  ivec2 block = (ivec2(gl_FragCoord.xy) + ivec2(0, top)) * 4;
  for (int i = 0; i < 16; i++) {
    ivec2 at = min(block + ivec2(i & 3, i >> 2), size - 1);
    p[i] = floor(texelFetch(picture, ${layered ? "ivec3(at, layer)" : "at"}, level) * 255. + .5);
  }
  blocks = pack();
}`;

interface Program {
  program: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

/**
 * Anything smaller than this, in bytes, is not worth the trouble. It also keeps
 * out the waves, which are directions and would come out grainy.
 */
const WORTH_IT = 1_500_000;

const inBlocks = (length: number) => Math.ceil(length / 4);
const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** Bytes in a block, and how many blocks to do per frame. */
const BLOCK = 16;
const PIECE = 48_000;

const SETTINGS = [
  "TEXTURE_WRAP_S",
  "TEXTURE_WRAP_T",
  "TEXTURE_MIN_FILTER",
  "TEXTURE_MAG_FILTER",
] as const;

interface Size {
  width: number;
  height: number;
  depth?: number;
}

interface Picture extends Size {
  close?: () => void;
}

/** What Three.js knows about a picture on the graphics chip. */
interface ChipSide {
  __webglTexture?: WebGLTexture;
  __version?: number;
}

interface Uniform {
  value: unknown;
}

interface Material {
  uniforms?: Record<string, Uniform>;
}

interface Painted {
  material?: Material;
}

/** Some rows of blocks, of one level of one layer. */
interface Piece {
  level: number;
  layer: number;
  /** The level's size in pixels, and its width in blocks. */
  w: number;
  h: number;
  across: number;
  top: number;
  rows: number;
  /** Where it goes in the buffer. */
  from: number;
}

/** Puts pieces together into one frame's work each. */
function* inTurns(pieces: Piece[]) {
  let some: Piece[] = [];
  let blocks = 0;
  for (const piece of pieces) {
    const size = piece.across * piece.rows;
    if (some.length > 0 && blocks + size > PIECE) {
      yield some;
      some = [];
      blocks = 0;
    }
    some.push(piece);
    blocks += size;
  }
  yield some;
}

/**
 * A picture with four unrelated things in one: road, kerb, grass and shade,
 * say. Blocks of colour would mix them up, so it becomes two pictures of two
 * things each, and the city is handed the second.
 */
type Split = (second: THREE.Texture) => void;
const splitOf = (texture: THREE.Texture) =>
  texture.userData.split as Split | undefined;

export function createLeanPictures(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  // Phones have no BC7. Their pictures come ready made, in ETC2.
  const bptc = gl.getExtension("EXT_texture_compression_bptc");
  const rgtc = gl.getExtension("EXT_texture_compression_rgtc");
  const programs = new Map<string, Program>();
  const done = new WeakSet<THREE.Texture>();
  const vertexArray = gl.createVertexArray();

  const programFor = (layered: boolean, pairs: boolean) => {
    const key = `${layered} ${pairs}`;
    const known = programs.get(key);
    if (known) return known;
    const program = gl.createProgram();
    const add = (type: number, source: string) => {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    };
    add(gl.VERTEX_SHADER, VERTEX);
    add(gl.FRAGMENT_SHADER, fragment(layered, pairs));
    gl.linkProgram(program);
    const made = {
      program,
      at: (name: string) => gl.getUniformLocation(program, name),
    };
    programs.set(key, made);
    return made;
  };

  const chipSide = (texture: THREE.Texture) =>
    renderer.properties.get(texture) as ChipSide;
  const onChip = (texture: THREE.Texture) => {
    const known = chipSide(texture);
    return known.__version === texture.version ? known.__webglTexture : null;
  };

  /** Waits for the chip without holding anything up. False if it never came. */
  const finished = async (fence: WebGLSync) => {
    gl.flush();
    for (let i = 0; i < 2000; i++) {
      const state = gl.clientWaitSync(fence, 0, 0);
      if (state === gl.WAIT_FAILED || gl.isContextLost()) return false;
      if (state !== gl.TIMEOUT_EXPIRED) return true;
      await nextFrame();
    }
    return false;
  };

  /**
   * The same picture in blocks, at a quarter of the size. With `first`, only
   * the two values from that one on. It goes a small piece per frame, so it can
   * be done while someone is looking round.
   */
  const tighten = async (texture: THREE.Texture, first?: number) => {
    const source = onChip(texture);
    const { width, height, depth } = texture.image as Size;
    const layered = texture instanceof THREE.DataArrayTexture;
    const layers = layered ? (depth ?? 1) : 1;
    const kind = layered ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    if (!bptc || !rgtc || !source) return null;
    const { program, at } = programFor(layered, first !== undefined);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;

    // Every level of every layer, cut across into pieces.
    const pieces: Piece[] = [];
    let bytes = 0;
    let levels = 0;
    for (let level = 0; ; level++) {
      const w = Math.max(1, width >> level);
      const h = Math.max(1, height >> level);
      const across = inBlocks(w);
      const down = inBlocks(h);
      const most = Math.max(1, Math.floor(PIECE / across));
      for (let layer = 0; layer < layers; layer++) {
        for (let top = 0; top < down; top += most) {
          const rows = Math.min(most, down - top);
          const from = bytes;
          pieces.push({ level, layer, w, h, across, top, rows, from });
          bytes += across * rows * BLOCK;
        }
      }
      levels++;
      if (!texture.generateMipmaps || (w === 1 && h === 1)) break;
    }

    const target = gl.createTexture();
    const frame = gl.createFramebuffer();
    const buffer = gl.createBuffer();
    const tight = gl.createTexture();
    const letGo = () => {
      gl.deleteFramebuffer(frame);
      gl.deleteTexture(target);
      gl.deleteBuffer(buffer);
      renderer.resetState();
    };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, target);
    const tallest = Math.min(inBlocks(height), PIECE);
    const { RGBA32UI, RGBA_INTEGER, UNSIGNED_INT } = gl;
    gl.texStorage2D(gl.TEXTURE_2D, 1, RGBA32UI, inBlocks(width), tallest);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      target,
      0
    );
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);

    const pack = ({ level, layer, w, h, across, top, rows, from }: Piece) => {
      gl.uniform1i(at("level"), level);
      gl.uniform1i(at("layer"), layer);
      gl.uniform1i(at("top"), top);
      gl.uniform2i(at("size"), w, h);
      gl.viewport(0, 0, across, rows);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.readPixels(0, 0, across, rows, RGBA_INTEGER, UNSIGNED_INT, from);
    };
    for (const some of inTurns(pieces)) {
      if (onChip(texture) !== source) {
        letGo();
        gl.deleteTexture(tight);
        return null;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(kind, source);
      gl.bindSampler(0, null);
      gl.useProgram(program);
      gl.bindVertexArray(vertexArray);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      for (const setting of [
        gl.BLEND,
        gl.DEPTH_TEST,
        gl.CULL_FACE,
        gl.SCISSOR_TEST,
        gl.STENCIL_TEST,
        gl.SAMPLE_ALPHA_TO_COVERAGE,
      ]) {
        gl.disable(setting);
      }
      gl.colorMask(true, true, true, true);
      gl.pixelStorei(gl.PACK_ALIGNMENT, 4);
      gl.uniform1i(at("picture"), 0);
      if (first !== undefined) gl.uniform1i(at("first"), first);
      some.forEach(pack);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindVertexArray(null);
      renderer.resetState();
      await nextFrame();
    }

    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    const arrived = fence && (await finished(fence));
    gl.deleteSync(fence);
    if (!arrived || onChip(texture) !== source) {
      letGo();
      gl.deleteTexture(tight);
      return null;
    }

    // The same settings as the picture it takes over from.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(kind, source);
    const settings = SETTINGS.map((name) => gl.getTexParameter(kind, gl[name]));
    gl.bindTexture(kind, tight);
    SETTINGS.forEach((name, i) => {
      gl.texParameteri(kind, gl[name], settings[i]);
    });
    const wide = gl.getExtension("EXT_texture_filter_anisotropic");
    if (wide && texture.anisotropy > 1) {
      const most = renderer.capabilities.getMaxAnisotropy();
      const wanted = Math.min(texture.anisotropy, most);
      gl.texParameterf(kind, wide.TEXTURE_MAX_ANISOTROPY_EXT, wanted);
    }
    const format =
      first === undefined
        ? bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT
        : rgtc.COMPRESSED_RED_GREEN_RGTC2_EXT;
    if (layered) gl.texStorage3D(kind, levels, format, width, height, layers);
    else gl.texStorage2D(kind, levels, format, width, height);

    const lay = ({ level, layer, w, h, across, top, rows, from }: Piece) => {
      const data = new Uint8Array(across * rows * BLOCK);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, from, data);
      const y = top * 4;
      const tall = Math.min(h - y, rows * 4);
      if (layered) {
        // prettier-ignore
        gl.compressedTexSubImage3D(kind, level, 0, y, layer, w, tall, 1, format, data);
      } else {
        gl.compressedTexSubImage2D(kind, level, 0, y, w, tall, format, data);
      }
    };
    for (const some of inTurns(pieces)) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(kind, tight);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      some.forEach(lay);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      renderer.resetState();
      await nextFrame();
    }
    letGo();
    return { tight, source, bytes };
  };

  /** Lets go of the page's own copy of a picture the chip already has. */
  const shed = (texture: THREE.Texture) => {
    const image = texture.image as Picture | null;
    if (!image || !onChip(texture)) return;
    // Read first: a closed picture says it is 0 by 0.
    const { width, height, depth = 1 } = image;
    if (texture instanceof THREE.CompressedTexture) texture.mipmaps = [];
    image.close?.();
    texture.image = { data: null, width, height, depth };
  };

  const isLoose = (texture: THREE.Texture) => {
    if (!bptc || (splitOf(texture) && !rgtc)) return false;
    if (texture.userData.exact) return false;
    if (texture instanceof THREE.CompressedTexture) return false;
    if (texture.format !== THREE.RGBAFormat) return false;
    if (texture.type !== THREE.UnsignedByteType) return false;
    const { width, height, depth = 1 } = texture.image as Size;
    // Blocks are four by four, and a picture has to be made of whole ones.
    if (width % 4 || height % 4) return false;
    return width * height * depth * 4 > WORTH_IT;
  };

  const inUse = (root: THREE.Object3D) => {
    const found = new Set<THREE.Texture>();
    root.traverse((object) => {
      const { material } = object as Painted;
      const uniforms: Uniform[] = Object.values(material?.uniforms ?? {});
      for (const { value } of uniforms) {
        if (value instanceof THREE.Texture) found.add(value);
      }
    });
    return found;
  };

  return {
    /**
     * Goes over a city's pictures, one at a time and only when it is `quiet`.
     * `skip` leaves out those that are about to be replaced.
     */
    async sweep(
      root: THREE.Object3D,
      quiet: () => Promise<void>,
      skip?: WeakSet<THREE.Texture>
    ) {
      for (const texture of inUse(root)) {
        if (done.has(texture) || skip?.has(texture)) continue;
        if (!onChip(texture)) continue;
        done.add(texture);
        await quiet();
        if (isLoose(texture)) {
          const split = splitOf(texture);
          const other = split ? await tighten(texture, 2) : null;
          const made = await tighten(texture, split ? 0 : undefined);
          if (made && (!split || other)) {
            await quiet();
            // Unless the city has let go of it meanwhile.
            if (onChip(texture) === made.source) {
              chipSide(texture).__webglTexture = made.tight;
              gl.deleteTexture(made.source);
              renderer.resetState();
              texture.userData.bytes = made.bytes * (other ? 2 : 1);
              if (other) split?.(new THREE.ExternalTexture(other.tight));
            } else {
              gl.deleteTexture(made.tight);
              if (other) gl.deleteTexture(other.tight);
            }
          }
        }
        shed(texture);
      }
    },
    /** Every picture in use now, with the page's own copies let go. */
    current(root: THREE.Object3D) {
      const pictures = inUse(root);
      for (const texture of pictures) shed(texture);
      return new WeakSet(pictures);
    },
  };
}
