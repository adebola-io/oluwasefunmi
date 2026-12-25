import simpleModel from "@/features/playground/data/images/train/cabin-simple.bin?url";
import cabinModel from "@/features/playground/data/images/train/cabin.bin?url";
import lampLightSmall from "@/features/playground/data/images/train/cabin-light-lamps-small.webp";
import lampLight from "@/features/playground/data/images/train/cabin-light-lamps.webp";
import skyLightSmall from "@/features/playground/data/images/train/cabin-light-sky-small.webp";
import skyLight from "@/features/playground/data/images/train/cabin-light-sky.webp";
import { CLOSE_SHADOW_GLSL, NOISE_GLSL, SHADOW_GLSL } from "./glsl";
import { loadTexture } from "./gpuTexture";
import type { Mat4 } from "./math3d";
import { createProgram, DEPTH_FS, type ProgramOptions } from "./program";
import { type DeviceProfile, fetchModel } from "./quality";
import { TRAIN_SCALE, type TrackPoint } from "./track";

// The inside of a coach: seats, tables, racks, walls. It is one real model,
// and the same one is drawn whether you look in through a window from across
// the board or sit in it.
//
// The model and its soft light are made in Blender (cabin3d/cabin.py in the
// art folder). It is the same mirrored both ways, so the file holds a quarter
// and it is drawn four times (instanced in 1 draw call for distant/shadow passes).

type Gl = WebGLRenderingContext | WebGL2RenderingContext;
export type Colour = readonly [number, number, number];

/** The file stores positions as 0..1 of this many coach units. */
const RANGE = 5 * TRAIN_SCALE;
const STRIDE = 16;
const QUARTERS = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
] as const;

const CABIN_VS = `
attribute vec3 aPos;
attribute float aMat;
attribute vec3 aNormal;
attribute vec2 aLight;
uniform mat4 uMvp;
uniform mat4 uLightVP;
uniform vec2 uModelPos;
uniform vec2 uRotZ;
uniform vec3 uScale;
invariant gl_Position;
varying vec3 vLocal;
varying vec3 vLocalN;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vLight;
varying vec4 vShadowPos;
varying float vMat;
vec3 turn(vec3 p) {
  return vec3(p.x * uRotZ.x - p.y * uRotZ.y, p.x * uRotZ.y + p.y * uRotZ.x, p.z);
}
void main() {
  vec3 sc = uScale;
#ifdef WEBGL2
  // When uScale.x == 0.0, draw all 4 mirrored quarters in 1 instanced draw call.
  if (sc.x == 0.0) {
    float fx = (gl_InstanceID == 1 || gl_InstanceID == 3) ? -1.0 : 1.0;
    float fy = (gl_InstanceID >= 2) ? -1.0 : 1.0;
    sc = vec3(fx * sc.z, fy * sc.z, sc.z);
  }
#endif
  vec3 p = aPos * sc;
  vLocal = p;
  vLocalN = aNormal * sign(sc);
  vNormal = turn(vLocalN);
  vWorld = turn(p) + vec3(uModelPos, 0.0);
  vLight = vec2(aLight.x, 1.0 - aLight.y);
  vShadowPos = uLightVP * vec4(vWorld + vNormal * 0.04, 1.0);
  vMat = aMat;
  gl_Position = uMvp * vec4(p, 1.0);
}
`;

const CABIN_FS = `
precision highp float;
uniform sampler2D uSkyLight;
uniform sampler2D uLampLight;
uniform vec3 uCamPos;
uniform vec2 uRotZ;
uniform vec3 uSky;
uniform vec3 uSun;
uniform vec3 uSunDir;
uniform vec3 uLamp;
varying vec3 vLocal;
varying vec3 vLocalN;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec2 vLight;
varying vec4 vShadowPos;
varying float vMat;
${NOISE_GLSL}
${SHADOW_GLSL}
${CLOSE_SHADOW_GLSL}

// What a shiny surface sees: the bright windows along both sides, and the
// dim cabin everywhere else. The ray is followed to the actual wall, so the
// reflections slide the way real ones do.
vec3 reflected(vec3 from, vec3 ray, float blur) {
  float side = ray.y >= 0.0 ? 1.0 : -1.0;
  float far = (side * 1.36 - from.y) / (abs(ray.y) < 0.02 ? side * 0.02 : ray.y);
  vec3 hit = from + ray * far;
  float bay = abs(abs(hit.x) - step(1.39, abs(hit.x)) * 2.784);
  float soft = 0.13 + blur * 0.9;
  float pane = smoothstep(1.02 + soft, 1.02 - soft, bay) * smoothstep(0.56 + soft, 0.56 - soft, abs(hit.z - 2.5));
  // A ray running along the coach meets neither side, so let the pane fade out
  // there instead of jumping from one wall to the other.
  pane *= smoothstep(0.05, 0.4, abs(ray.y));
  float up = smoothstep(0.35, 0.95, ray.z);
  // Light from the lamps comes from above, and the floor gives little back.
  float level = 0.5 + 0.5 * ray.z;
  return uSky * (pane * 1.5 + 0.03) + uLamp * (0.008 + 0.07 * level * level + 0.16 * up);
}

void main() {
  if (vMat > 8.5 && vMat < 9.5) { // lamp glass, which gives light itself
    gl_FragColor = vec4(pow(min(uLamp * 1.5 + 0.12, 1.0), vec3(1.0 / 2.2)), 1.0);
    return;
  }

  vec3 local = vLocal * ${(1 / TRAIN_SCALE).toFixed(6)};
  vec3 n = normalize(vNormal);
  vec3 toCam = uCamPos - vWorld;
  float camDist = length(toCam);
  vec3 v = toCam / max(camDist, 0.0001);
  // Both sides of thin parts are drawn, so face the viewer.
  float flip = dot(n, v) < 0.0 ? -1.0 : 1.0;
  n *= flip;
  vec3 ln = normalize(vLocalN) * flip;
  float near = exp(-camDist * 0.12);

  vec3 col = vec3(0.02);
  float rough = 0.5;
  float shine = 0.04;
  float metal = 0.0;
  // Share of the sun it takes. Thin sunlit edges of dark paint glare at full.
  float bask = 1.0;
  if (vMat < 0.5) { // painted walls
    col = vec3(0.020, 0.078, 0.045);
    rough = 0.22;
  } else if (vMat < 1.5) { // ceiling
    col = vec3(0.60, 0.53, 0.41);
    rough = 0.6;
  } else if (vMat < 2.5) { // leather
    vec2 at = abs(ln.z) > 0.6 ? local.xy : (abs(ln.x) > 0.6 ? local.yz : local.xz);
    float wear = noise2(at * 5.0);
    if (near > 0.04) {
#ifdef QUALITY_LOW
      float grain = noise2(at * 110.0);
#else
      float grain = noise2(at * 95.0) * 0.6 + noise2(at * 210.0) * 0.4;
#endif
      col = vec3(0.52, 0.125, 0.040) * (0.88 + 0.16 * wear) * (1.0 + (grain - 0.5) * 0.30 * near);
      rough = 0.40 + (grain - 0.5) * 0.22 * near;
    } else {
      col = vec3(0.52, 0.125, 0.040) * (0.88 + 0.16 * wear);
      rough = 0.40;
    }
  } else if (vMat < 3.5) { // headrest cloth
    col = vec3(0.76, 0.72, 0.64);
    if (near > 0.04) {
      vec2 at = abs(ln.x) > 0.6 ? local.yz : local.xy;
      float weave = 0.5 + 0.25 * (sin(at.x * 520.0) + sin(at.y * 520.0));
      col *= (1.0 - 0.07 * weave * near);
    }
    rough = 0.95;
    shine = 0.015;
  } else if (vMat < 5.5) { // table, floor
    bool isTable = vMat < 4.5;
    float plank = isTable ? 0.0 : floor((local.y + 1.36) / 0.19429);
    vec2 at = vec2(local.x * 1.3 + plank * 7.3, local.y * 9.0 + plank * 3.1);
    float wave = at.y + noise2(at * vec2(1.4, 0.6)) * 2.4;
    float ring = 0.5 + 0.5 * sin(wave * 6.5);
    float fibreTerm = near > 0.04 ? 0.22 * (noise2(vec2(local.x * 9.0, local.y * 190.0)) - 0.5) * near : 0.0;
    col = isTable ? vec3(0.40, 0.19, 0.075) : vec3(0.125, 0.056, 0.028) * (0.75 + 0.5 * hash21(vec2(plank, 4.0)));
    col *= 0.78 + 0.26 * ring + fibreTerm;
    rough = isTable ? 0.20 : 0.34;
  } else if (vMat < 6.5) { // brass
    col = vec3(0.80, 0.52, 0.19);
    rough = 0.24;
    metal = 1.0;
  } else if (vMat < 7.5) { // steel window frames
    col = vec3(0.64, 0.64, 0.62);
    rough = 0.28;
    metal = 1.0;
  } else if (vMat < 8.5) { // enamel seat frames, and after them the window seals
    col = vec3(0.014, 0.058, 0.034);
    rough = 0.18;
    bask = 0.22;
  }

  vec3 sky = texture2D(uSkyLight, vLight).rgb;
  vec3 lamp = texture2D(uLampLight, vLight).rgb;
  vec3 soft = uSky * sky * sky * 0.9 + uLamp * pow(lamp * lamp * 1.6, vec3(1.35));

  float facing = max(dot(n, uSunDir), 0.0);
  float hasSun = step(0.001, uSun.x + uSun.y + uSun.z);
  float lit = (facing > 0.0 && hasSun > 0.5) ? sampleCloseShadow(vShadowPos) : 0.0;
  vec3 sun = uSun * facing * lit * bask;

  vec3 ray = reflect(-v, n);
  vec3 lray = vec3(ray.x * uRotZ.x + ray.y * uRotZ.y, ray.y * uRotZ.x - ray.x * uRotZ.y, ray.z);
  // Held back at the very rim, where it would break up into bright dots.
  float e = 1.0 - max(dot(n, v), 0.16);
  float e2 = e * e;
  float edge = e2 * e2 * e;
  vec3 f0 = mix(vec3(shine), col, metal);
  vec3 fresnel = f0 + (max(vec3(1.0 - rough), f0) - f0) * edge;
  // Corners that get little light reflect little too.
  float open = clamp(dot(sky + lamp, vec3(0.45)) * 1.6, 0.12, 1.0);
  vec3 shiny = reflected(local, lray, rough * rough) * fresnel * open;
  if (lit > 0.001) {
    float gloss = pow(max(dot(ray, uSunDir), 0.0), mix(220.0, 12.0, rough)) * lit;
    shiny += uSun * fresnel * gloss * mix(3.0, 0.4, rough);
  }

  vec3 rgb = col * (1.0 - metal) * (soft + sun) + shiny + col * metal * soft * 0.35;
  // Filmic curve, then to screen values.
  rgb = rgb * (2.51 * rgb + 0.03) / (rgb * (2.43 * rgb + 0.59) + 0.14);
  gl_FragColor = vec4(pow(clamp(rgb, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`;

const UNIFORMS = [
  "uMvp",
  "uLightVP",
  "uModelPos",
  "uRotZ",
  "uScale",
  "uSkyLight",
  "uLampLight",
  "uShadowMap",
  "uCamPos",
  "uSky",
  "uSun",
  "uSunDir",
  "uLamp",
] as const;
type Uniform = (typeof UNIFORMS)[number];
const ATTRIBUTES = ["aPos", "aMat", "aNormal", "aLight"] as const;

/** A shadow map and the view it was drawn from. */
export interface SunShadow {
  map: WebGLTexture | null;
  vp: Mat4;
}

/** The light falling on a cabin. All colours are linear light. */
export interface CabinLight {
  /** From the windows, all round. */
  sky: Colour;
  sun: Colour;
  sunDir: Colour;
  /** The cabin's own ceiling lamps. */
  lamp: Colour;
}

/** The box one quarter of a cabin fits in: its far corner, floor and roof. */
const Q_LONG = 4.6 * TRAIN_SCALE;
const Q_WIDE = 1.7 * TRAIN_SCALE;
const Q_LOW = 1 * TRAIN_SCALE;
const Q_HIGH = 3.6 * TRAIN_SCALE;

/** Zero-allocation check for whether any of a quarter could be in view. */
function isOnScreen(mvp: Mat4, flipX: number, flipY: number) {
  let p0 = 0;
  let p1 = 0;
  let p2 = 0;
  let p3 = 0;
  let p4 = 0;
  const fx = flipX * Q_LONG;
  const fy = flipY * Q_WIDE;
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? fx : 0;
    const y = i & 2 ? fy : 0;
    const z = i & 4 ? Q_HIGH : Q_LOW;
    const sx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
    const sy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
    const w = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
    if (sx < -w) p0++;
    if (sx > w) p1++;
    if (sy < -w) p2++;
    if (sy > w) p3++;
    if (w < 0) p4++;
  }
  return p0 < 8 && p1 < 8 && p2 < 8 && p3 < 8 && p4 < 8;
}

export class Cabin {
  private program: WebGLProgram;
  private depthProgram: WebGLProgram;
  private depthMvp: WebGLUniformLocation | null;
  private depthScale: WebGLUniformLocation | null;
  private at = {} as Record<Uniform, WebGLUniformLocation | null>;
  private attributes: number[];
  private corners: WebGLBuffer | null = null;
  private indexes: WebGLBuffer | null = null;
  private count = 0;
  /** Far fewer triangles over the same corners, for coaches seen from afar & shadows. */
  private simple: WebGLBuffer | null = null;
  private simpleCount = 0;
  private fullVao: WebGLVertexArrayObject | null = null;
  private simpleVao: WebGLVertexArrayObject | null = null;
  private shadowVao: WebGLVertexArrayObject | null = null;
  private shadowAttribBound = -1;
  private sky: WebGLTexture | null = null;
  private lamps: WebGLTexture | null = null;
  private destroyed = false;
  private isWebGL2: boolean;
  /** Settles once the cabin can be drawn. */
  readonly ready: Promise<void>;

  constructor(
    private gl: Gl,
    programOpts: ProgramOptions,
    profile: DeviceProfile
  ) {
    this.isWebGL2 = programOpts.isWebGL2;
    this.program = createProgram(
      gl,
      CABIN_VS,
      CABIN_FS,
      programOpts,
      ATTRIBUTES
    );
    this.depthProgram = createProgram(
      gl,
      CABIN_VS,
      DEPTH_FS,
      programOpts,
      ATTRIBUTES
    );
    this.depthMvp = gl.getUniformLocation(this.depthProgram, "uMvp");
    this.depthScale = gl.getUniformLocation(this.depthProgram, "uScale");
    for (const name of UNIFORMS) {
      this.at[name] = gl.getUniformLocation(this.program, name);
    }
    this.attributes = ATTRIBUTES.map((name) =>
      gl.getAttribLocation(this.program, name)
    );
    this.ready = this.load(profile);
  }

  private createVao(indexBuffer: WebGLBuffer): WebGLVertexArrayObject | null {
    if (!this.isWebGL2 || !this.corners) return null;
    const gl2 = this.gl as WebGL2RenderingContext;
    const vao = gl2.createVertexArray();
    if (!vao) return null;
    gl2.bindVertexArray(vao);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, this.corners);
    const [pos, mat, normal, light] = this.attributes;
    gl2.enableVertexAttribArray(pos);
    gl2.vertexAttribPointer(pos, 3, gl2.UNSIGNED_SHORT, true, STRIDE, 0);
    gl2.enableVertexAttribArray(mat);
    gl2.vertexAttribPointer(mat, 1, gl2.UNSIGNED_SHORT, false, STRIDE, 6);
    gl2.enableVertexAttribArray(normal);
    gl2.vertexAttribPointer(normal, 3, gl2.BYTE, true, STRIDE, 8);
    gl2.enableVertexAttribArray(light);
    gl2.vertexAttribPointer(light, 2, gl2.UNSIGNED_SHORT, true, STRIDE, 12);
    gl2.bindBuffer(gl2.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl2.bindVertexArray(null);
    return vao;
  }

  private async load(profile: DeviceProfile) {
    const gl = this.gl;
    const [maxW, maxH] = profile.texCaps.cabinLight;
    const options = {
      repeats: false as const,
      mipmaps: false,
      maxWidth: maxW,
      maxHeight: maxH,
      format: profile.useRgb565 ? ("rgb565" as const) : ("rgba" as const),
      serialized: profile.serializeTextureUploads,
    };
    const skyUrl = profile.useSmallAssets ? skyLightSmall : skyLight;
    const lampUrl = profile.useSmallAssets ? lampLightSmall : lampLight;
    // Always load cabin-simple.bin (14 KB) on ALL tiers so distant coaches and
    // shadow passes use 5x fewer triangles even on desktop!
    const [model, simple, sky, lamps] = await Promise.all([
      fetchModel(cabinModel),
      fetchModel(simpleModel),
      loadTexture(gl, this.isWebGL2, skyUrl, options),
      loadTexture(gl, this.isWebGL2, lampUrl, options),
    ]);
    if (this.destroyed) {
      for (const tex of [sky, lamps]) if (tex) gl.deleteTexture(tex);
      return;
    }
    const [cornerCount, indexCount] = new Uint32Array(model, 0, 2);
    const split = 8 + cornerCount * STRIDE;
    this.corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Uint8Array(model, 8, cornerCount * STRIDE),
      gl.STATIC_DRAW
    );
    this.indexes = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexes);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array(model, split, indexCount),
      gl.STATIC_DRAW
    );
    if (simple) {
      this.simple = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.simple);
      gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(simple),
        gl.STATIC_DRAW
      );
      this.simpleCount = simple.byteLength / 2;
    }
    if (this.indexes) this.fullVao = this.createVao(this.indexes);
    if (this.simple) this.simpleVao = this.createVao(this.simple);
    this.count = indexCount;
    this.sky = sky;
    this.lamps = lamps;
  }

  /**
   * Works out what is in front before `draw` paints any of it. Seats, tables
   * and racks hide each other, and without this each was painted in full, up to
   * six times over in the same spot.
   */
  drawDepth(mvp: Mat4) {
    if (!this.count || !this.fullVao) return;
    const gl = this.gl as WebGL2RenderingContext;
    gl.useProgram(this.depthProgram);
    gl.colorMask(false, false, false, false);
    gl.bindVertexArray(this.fullVao);
    gl.uniformMatrix4fv(this.depthMvp, false, mvp);
    this.drawQuarters(mvp, this.depthScale, this.count);
    gl.bindVertexArray(null);
    gl.colorMask(true, true, true, true);
  }

  /** Leaves out the quarters behind the camera or off to the side. */
  private drawQuarters(
    mvp: Mat4,
    scale: WebGLUniformLocation | null,
    count: number
  ) {
    const { gl } = this;
    for (const [flipX, flipY] of QUARTERS) {
      if (!isOnScreen(mvp, flipX, flipY)) continue;
      gl.uniform3f(scale, flipX * RANGE, flipY * RANGE, RANGE);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
  }

  /** Sets up for `draw`. Call once, then `draw` for each coach. */
  begin(camera: Colour) {
    const { gl, at } = this;
    if (!this.count) return false;
    gl.useProgram(this.program);
    if (!this.isWebGL2) {
      const [pos, mat, normal, light] = this.attributes;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
      for (const a of this.attributes) gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(pos, 3, gl.UNSIGNED_SHORT, true, STRIDE, 0);
      gl.vertexAttribPointer(mat, 1, gl.UNSIGNED_SHORT, false, STRIDE, 6);
      gl.vertexAttribPointer(normal, 3, gl.BYTE, true, STRIDE, 8);
      gl.vertexAttribPointer(light, 2, gl.UNSIGNED_SHORT, true, STRIDE, 12);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sky);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.lamps);
    gl.activeTexture(gl.TEXTURE1);
    gl.uniform1i(at.uSkyLight, 0);
    gl.uniform1i(at.uShadowMap, 1);
    gl.uniform1i(at.uLampLight, 2);
    gl.uniform3f(at.uCamPos, camera[0], camera[1], camera[2]);
    return true;
  }

  /**
   * Draws one coach's cabin. `mvp` already holds the coach's place. `isNear`
   * is for the coach you are in or getting into.
   */
  draw(
    mvp: Mat4,
    pt: TrackPoint,
    cos: number,
    sin: number,
    light: CabinLight,
    shadow: SunShadow,
    isNear: boolean
  ) {
    const { gl, at } = this;
    gl.bindTexture(gl.TEXTURE_2D, shadow.map);
    gl.uniformMatrix4fv(at.uLightVP, false, shadow.vp);
    gl.uniformMatrix4fv(at.uMvp, false, mvp);
    gl.uniform2f(at.uModelPos, pt.x, pt.y);
    gl.uniform2f(at.uRotZ, cos, sin);
    gl.uniform3f(at.uSky, light.sky[0], light.sky[1], light.sky[2]);
    gl.uniform3f(at.uSun, light.sun[0], light.sun[1], light.sun[2]);
    gl.uniform3f(at.uSunDir, light.sunDir[0], light.sunDir[1], light.sunDir[2]);
    gl.uniform3f(at.uLamp, light.lamp[0], light.lamp[1], light.lamp[2]);

    const isSimple = this.simple !== null && !isNear;
    const count = isSimple ? this.simpleCount : this.count;

    if (this.isWebGL2) {
      const gl2 = gl as WebGL2RenderingContext;
      gl2.bindVertexArray(isSimple ? this.simpleVao : this.fullVao);
      if (isSimple) {
        // Distant coaches: draw all 4 mirrored quarters in 1 instanced draw call!
        gl.uniform3f(at.uScale, 0, 0, RANGE);
        gl2.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, 4);
        return;
      }
    } else {
      gl.bindBuffer(
        gl.ELEMENT_ARRAY_BUFFER,
        isSimple ? this.simple : this.indexes
      );
    }

    this.drawQuarters(mvp, at.uScale, count);
  }

  /** Must follow the last `draw`, so later meshes start from a clean slate. */
  end() {
    if (this.isWebGL2) {
      (this.gl as WebGL2RenderingContext).bindVertexArray(null);
    } else {
      for (const a of this.attributes) this.gl.disableVertexAttribArray(a);
    }
  }

  /** Draws the cabin into a shadow map whose program is already in use. */
  drawShadow(aPos: number, uScale: WebGLUniformLocation | null) {
    const gl = this.gl;
    if (!this.count || !this.corners) return;
    const idx = this.simple ?? this.indexes;
    const count = this.simple ? this.simpleCount : this.count;

    if (this.isWebGL2) {
      const gl2 = gl as WebGL2RenderingContext;
      if (!this.shadowVao || this.shadowAttribBound !== aPos) {
        if (this.shadowVao) gl2.deleteVertexArray(this.shadowVao);
        this.shadowVao = gl2.createVertexArray();
        this.shadowAttribBound = aPos;
        gl2.bindVertexArray(this.shadowVao);
        gl2.bindBuffer(gl2.ARRAY_BUFFER, this.corners);
        gl2.enableVertexAttribArray(aPos);
        gl2.vertexAttribPointer(aPos, 3, gl2.UNSIGNED_SHORT, true, STRIDE, 0);
        gl2.bindBuffer(gl2.ELEMENT_ARRAY_BUFFER, idx);
      } else {
        gl2.bindVertexArray(this.shadowVao);
      }
      // All 4 mirrored cabin quarters in ONE instanced shadow draw call!
      gl.uniform3f(uScale, 0, 0, RANGE);
      gl2.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, 4);
      gl.uniform3f(uScale, 1, 1, 1);
      gl2.bindVertexArray(null);
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.UNSIGNED_SHORT, true, STRIDE, 0);
    for (let q = 0; q < 4; q++) {
      gl.uniform3f(
        uScale,
        QUARTERS[q][0] * RANGE,
        QUARTERS[q][1] * RANGE,
        RANGE
      );
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    }
    gl.uniform3f(uScale, 1, 1, 1);
  }

  destroy() {
    this.destroyed = true;
    const gl = this.gl;
    if (this.isWebGL2) {
      const gl2 = gl as WebGL2RenderingContext;
      if (this.fullVao) gl2.deleteVertexArray(this.fullVao);
      if (this.simpleVao) gl2.deleteVertexArray(this.simpleVao);
      if (this.shadowVao) gl2.deleteVertexArray(this.shadowVao);
    }
    gl.deleteProgram(this.program);
    gl.deleteProgram(this.depthProgram);
    for (const buffer of [this.corners, this.indexes, this.simple]) {
      gl.deleteBuffer(buffer);
    }
    for (const tex of [this.sky, this.lamps]) gl.deleteTexture(tex);
  }
}
