import { Cabin, type CabinLight, type Colour, type SunShadow } from "./cabin";
import {
  buildSunVP,
  createView,
  type Lean,
  type RidePlan,
  rideSeconds,
  rideZoom,
  seatedView,
  smooth,
  swingEndOf,
  tunnelCutaway,
  updateView,
} from "./camera";
import {
  BATCH_VERTEX_STRIDE,
  type BatchedMeshData,
  buildCarMeshes,
  buildDeckMeshes,
  buildPlinthMeshes,
  buildTrackMeshes,
  buildTunnelMeshes,
  type MeshData,
  mergeSceneBatch,
  mergeShadowBatch,
} from "./geometry";
import { NOISE_GLSL, SHADOW_GLSL } from "./glsl";
import { uploadTexture } from "./gpuTexture";
import { LandscapeRenderer } from "./landscape";
import {
  copyMat4,
  createFrustumPlanes,
  createMat4,
  extractFrustumPlanes,
  frustumIntersectsAABB,
  frustumIntersectsSphere,
  type Mat4,
  pointInProjectedQuad,
  projectToScreenInto,
  rotateZCosSinMat4,
  translateMat4,
} from "./math3d";
import { createProgram, type ProgramOptions } from "./program";
import { type DeviceProfile, getDeviceProfile } from "./quality";
import { type Jolt, railMotionInto, STILL } from "./railMotion";
import { bakeShadowCanvas, COACH_PALETTE } from "./textures";
import {
  CAR,
  CAR_GAP_SECONDS,
  LAP_SECONDS,
  pointOnTrackInto,
  type TrackPoint,
  TUNNEL,
} from "./track";
import { STOPS, SUN_DIR, TUNNEL_CABIN, type World } from "./worlds";

export type Stage = "toy" | "moving" | "inside";

export interface PickResult {
  carIndex: number;
  windowIndex: number;
}

type Gl = WebGLRenderingContext | WebGL2RenderingContext;

interface GpuBatch {
  buffer: WebGLBuffer;
  vao: WebGLVertexArrayObject | null;
  count: number;
}

interface ShadowMesh {
  buffer: WebGLBuffer;
  vao: WebGLVertexArrayObject | null;
  count: number;
}

interface ShadowLocations {
  aPos: number;
  uLightVP: WebGLUniformLocation | null;
  uModelPos: WebGLUniformLocation | null;
  uRotZ: WebGLUniformLocation | null;
  uScale: WebGLUniformLocation | null;
}

interface SceneLocations {
  aPos: number;
  aNormal: number;
  aUv: number;
  aMatColor: number;
  aMatProps: number;
  uMvp: WebGLUniformLocation | null;
  uLightVP: WebGLUniformLocation | null;
  uModelPos: WebGLUniformLocation | null;
  uRotZ: WebGLUniformLocation | null;
  uCamPos: WebGLUniformLocation | null;
  uTex: WebGLUniformLocation | null;
  uShadowMap: WebGLUniformLocation | null;
  uColor: WebGLUniformLocation | null;
  uUseTex: WebGLUniformLocation | null;
  uDay: WebGLUniformLocation | null;
  uSun: WebGLUniformLocation | null;
  uAir: WebGLUniformLocation | null;
  uReveal: WebGLUniformLocation | null;
  uGlow: WebGLUniformLocation | null;
}

interface ShadowTarget extends SunShadow {
  map: WebGLTexture;
  depth: WebGLRenderbuffer | null;
  frame: WebGLFramebuffer;
  isDepthOnly: boolean;
}

interface RendererBatches {
  board: GpuBatch;
  track: GpuBatch;
  tunnel: GpuBatch;
  engine: GpuBatch;
  coach: GpuBatch;
  coachSeat: GpuBatch;
  carShadow: GpuBatch;
  coachGlassAll: GpuBatch;
  engineGlass: GpuBatch;
}

interface ShadowBatches {
  staticAll: ShadowMesh;
  tunnelOnly: ShadowMesh;
  engine: ShadowMesh;
  coach: ShadowMesh;
}

interface CarPose {
  pt: TrackPoint;
  cos: number;
  sin: number;
  mvp: Mat4;
  visible: boolean;
  tunnelDepth: number;
}

// Studio product-photography material modes:
// 0 = glossy enamel / brushed metal   1 = tangential dark ebony wood grain
// 2 = satin charcoal tunnel / chassis 3 = matte anodized charcoal center deck
// 4 = glossy semi-transparent tinted window glass
// 5 = the inside of the tunnel, lit only by its row of lamps
const MAT_SMOOTH = 0;
const MAT_WOOD = 1;
const MAT_POWDER = 2;
const MAT_DECK = 3;
const MAT_GLASS = 4;
const MAT_VAULT = 5;

const SHADOW_VS = `
attribute vec3 aPos;
uniform mat4 uLightVP;
uniform vec2 uModelPos;
uniform vec2 uRotZ;
uniform vec3 uScale;
void main() {
  vec3 sc = uScale;
#ifdef WEBGL2
  // When uScale.x == 0.0, draw all 4 mirrored cabin quarters in 1 instanced call.
  if (sc.x == 0.0) {
    float fx = (gl_InstanceID == 1 || gl_InstanceID == 3) ? -1.0 : 1.0;
    float fy = (gl_InstanceID >= 2) ? -1.0 : 1.0;
    sc = vec3(fx * sc.z, fy * sc.z, sc.z);
  }
#endif
  vec3 p = aPos * sc;
  vec3 wp = vec3(
    p.x * uRotZ.x - p.y * uRotZ.y + uModelPos.x,
    p.x * uRotZ.y + p.y * uRotZ.x + uModelPos.y,
    p.z
  );
  gl_Position = uLightVP * vec4(wp, 1.0);
}
`;

const SHADOW_FS = `
#ifdef SHADOW_HW
void main() {}
#else
precision highp float;
vec4 packDepth(float d) {
  const vec4 bitShift = vec4(1.0, 255.0, 65025.0, 16581375.0);
  const vec4 bitMask = vec4(1.0 / 255.0, 1.0 / 255.0, 1.0 / 255.0, 0.0);
  vec4 comp = fract(d * bitShift);
  comp -= comp.yzww * bitMask;
  return comp;
}
void main() {
  gl_FragColor = packDepth(gl_FragCoord.z);
}
#endif
`;

const SCENE_VS = `
attribute vec3 aPos;
attribute vec3 aNormal;
attribute vec2 aUv;
attribute vec4 aMatColor;
attribute vec4 aMatProps;
uniform mat4 uMvp;
uniform mat4 uLightVP;
uniform vec2 uModelPos;
uniform vec2 uRotZ;
uniform vec4 uColor;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec4 vShadowPos;
varying vec3 vBaseRgb;
varying vec3 vMatProps;
void main() {
  vUv = aUv;
  vLocalPos = aPos;
  vBaseRgb = mix(aMatColor.rgb, uColor.rgb, aMatColor.a);
  vMatProps = vec3(aMatProps.x, aMatProps.y, aMatProps.z * 0.01);
  vec3 wn = vec3(
    aNormal.x * uRotZ.x - aNormal.y * uRotZ.y,
    aNormal.x * uRotZ.y + aNormal.y * uRotZ.x,
    aNormal.z
  );
  vNormal = wn;
  vec3 wp = vec3(
    aPos.x * uRotZ.x - aPos.y * uRotZ.y + uModelPos.x,
    aPos.x * uRotZ.y + aPos.y * uRotZ.x + uModelPos.y,
    aPos.z
  );
  vWorldPos = wp;
  vShadowPos = uLightVP * vec4(wp + wn * 0.11, 1.0);
  gl_Position = uMvp * vec4(aPos, 1.0);
}
`;

// Pre-normalized directional studio lights (avoids per-pixel normalize calls).
const SCENE_FS = `
precision highp float;
uniform sampler2D uTex;
uniform vec4 uColor;
uniform vec3 uCamPos;
uniform float uUseTex;
uniform float uDay;
uniform vec3 uSun;
uniform vec3 uAir;
uniform float uReveal;
uniform float uGlow;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec4 vShadowPos;
varying vec3 vBaseRgb;
varying vec3 vMatProps;

${NOISE_GLSL}
${SHADOW_GLSL}

const vec3 L_KEY = vec3(-0.46117, -0.64163, 0.61155);
const vec3 L_LEFT_FILL = vec3(-0.78103, 0.34045, 0.52069);
const vec3 L_FRONT = vec3(0.17996, 0.87982, 0.43991);
const vec3 L_FRONT_KEY = vec3(-0.35325, 0.65604, 0.66613);

// Karis representative-point rectangular studio softbox specular reflection.
float softboxSpec(vec3 wp, vec3 n, vec3 v, vec3 sbCenter, vec2 sbHalf, float rough) {
  vec3 refl = reflect(-v, n);
  float tPlane = (sbCenter.z - wp.z) / max(refl.z, 0.14);
  vec2 hitXY = wp.xy + refl.xy * tPlane;
  vec2 clampedXY = clamp(hitXY, sbCenter.xy - sbHalf, sbCenter.xy + sbHalf);
  vec3 l = normalize(vec3(clampedXY, sbCenter.z) - wp);
  vec3 h = normalize(l + v);
  float ndh = max(dot(n, h), 0.0);
  float a = rough * rough;
  float a2 = a * a;
  float denom = ndh * ndh * (a2 - 1.0) + 1.0;
  float d = a2 / (3.14159 * denom * denom + 0.0001);
  float f1 = 1.0 - max(dot(n, v), 0.0);
  float f2 = f1 * f1;
  float fresnel = 0.06 + 0.94 * f2 * f2;
  vec2 diff = hitXY - clampedXY;
  float falloff = exp(-dot(diff, diff) / (460.0 + rough * 1800.0));
  return min(d * fresnel * 0.24, 1.8) * (0.28 + 0.72 * falloff);
}

void main() {
  float mat = vMatProps.x;
  float lit = vMatProps.y;
  float spec = vMatProps.z;

  vec4 base = vec4(vBaseRgb, uColor.a);
  if (uUseTex > 0.5) {
    vec4 tex = texture2D(uTex, vUv);
    base = vec4(tex.rgb * vBaseRgb, tex.a * uColor.a);
  }

  if (mat > 4.5) {
    // Bare dark tunnel walls with a warm lamp every few sleepers.
    float apart = 2.6;
    float along = abs(mod(vWorldPos.x - ${TUNNEL.from.toFixed(1)} + apart * 0.5, apart) - apart * 0.5);
    float up = vWorldPos.z - 5.05;
    float pool = exp(-(along * along * 1.1 + up * up * 0.5));
    float rough = 0.85 + 0.3 * noise2(vec2(vWorldPos.x * 3.0, vWorldPos.z * 4.0));
    vec3 wall = vec3(0.016, 0.016, 0.019) + vec3(0.52, 0.30, 0.13) * pool * 0.55 * rough;
    float lamp = smoothstep(0.34, 0.31, along) * smoothstep(0.085, 0.07, abs(up));
    gl_FragColor = vec4(mix(wall, vec3(1.0, 0.86, 0.62), lamp), base.a);
    return;
  }

  if (lit < 0.5 && mat < 3.5) {
    gl_FragColor = base;
    return;
  }

  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(uCamPos - vWorldPos);

  if (mat > 3.5) {
    // Glossy semi-transparent dark-tinted coach glass with Fresnel & softbox glint.
    float ndv = abs(dot(n, viewDir));
    float f = 1.0 - ndv;
    float fresnel = f * f * sqrt(f);
    vec3 softDir = normalize(vec3(16.0, -30.0, 42.0) - vWorldPos);
    vec3 halfS = normalize(softDir + viewDir);
    float specSharp = pow(max(abs(dot(n, halfS)), 0.0), 72.0) * 0.78;
    float specFront = pow(max(abs(dot(n, normalize(L_FRONT_KEY + viewDir))), 0.0), 54.0) * 0.45;
    float fuv = fract(vUv.x * 0.85 + vUv.y * 0.65);
    float diag = smoothstep(0.32, 0.60, fuv);
    float streak = diag * (1.0 - smoothstep(0.60, 0.76, fuv)) * 0.14;
    vec3 glassRgb = base.rgb + vec3(0.78, 0.84, 0.92) * (fresnel * 0.34 + specSharp + specFront + streak);
    float glassA = clamp(base.a + fresnel * 0.30 + (specSharp + specFront) * 0.42, 0.0, 0.92) * uColor.a;
    gl_FragColor = vec4(glassRgb, glassA);
    return;
  }

  float rough = 0.24;
  float edgeAo = 1.0;

  if (mat > 0.5 && mat < 1.5) {
    // Tangential brushed dark ebony wood grain wrapping smoothly along the oval rim.
    float arc = vUv.x * 0.14;
    float across = vUv.y * 4.2;
    float wave = across + noise2(vec2(arc * 1.4, across * 0.75)) * 2.1;
    float fiber = 0.5 + 0.5 * sin(wave * 5.2);
#ifdef QUALITY_LOW
    float pore = noise2(vec2(arc * 7.5, across * 14.0));
    base.rgb *= 0.74 + 0.26 * fiber + 0.22 * pore;
#else
    float pore = noise2(vec2(arc * 7.5, across * 14.0));
    float streak = noise2(vec2(arc * 0.8, across * 9.0));
    base.rgb *= 0.68 + 0.26 * fiber + 0.16 * pore + 0.14 * streak;
#endif
    rough = 0.26 + 0.12 * (1.0 - fiber);
  } else if (mat > 1.5 && mat < 2.5) {
    // Sleek fine brushed satin charcoal (tunnel arch & dark chassis).
    float brush = noise2(vec2(vLocalPos.x * 2.5, vLocalPos.y * 18.0 + vLocalPos.z * 18.0));
    base.rgb *= 0.90 + 0.14 * brush;
    rough = 0.26;
  } else if (mat > 2.5 && mat < 3.5) {
    // Tactile matte bead-blasted anodized charcoal-slate center plate.
    float grain1 = noise2(vWorldPos.xy * 5.5);
#ifdef QUALITY_LOW
    base.rgb *= 0.96 + 0.08 * grain1;
#else
    float grain2 = noise2(vWorldPos.xy * 18.0);
    base.rgb *= 0.95 + 0.06 * grain1 + 0.04 * grain2;
    n = normalize(n + vec3((grain2 - 0.5) * 0.035, (grain1 - 0.5) * 0.035, 0.0));
#endif
    rough = 0.34;
    vec2 q = abs(vWorldPos.xy - vec2(42.0, 22.0)) - vec2(23.0, 3.0);
    float edgeDist = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 15.25;
    edgeAo = mix(0.62, 1.0, smoothstep(-0.1, -2.6, edgeDist));
  }

  float shadow = sampleShadow(vShadowPos);
  float hemi = n.z * 0.5 + 0.5;
  float ndlKey = max(dot(n, L_KEY), 0.0);
  vec3 litRgb = vec3(0.0);

  // Skip the entire studio softbox lighting pass when fully outdoors (uDay == 1)!
  if (uDay < 0.999) {
    float ndlLeft = max(dot(n, L_LEFT_FILL), 0.0);
    float ndlFront = max(dot(n, L_FRONT), 0.0);
    float boardFalloff = mix(0.54, 1.32, smoothstep(88.0, 4.0, vWorldPos.x));
    vec3 amb = mix(vec3(0.09, 0.096, 0.108), vec3(0.21, 0.222, 0.245), hemi) * edgeAo;

    float shDiff = mix(0.14, 1.0, shadow);
    vec3 directDiff =
      vec3(1.26, 1.28, 1.32) * ndlKey * shDiff * boardFalloff +
      vec3(0.38, 0.40, 0.44) * ndlLeft * mix(0.36, 1.0, shadow) * boardFalloff +
      vec3(0.32, 0.34, 0.38) * ndlFront * mix(0.46, 1.0, shadow);

    litRgb = base.rgb * (amb + directDiff);

    if (spec > 0.01) {
      float specRough = mat > 2.5 ? 0.44 : (mat > 0.5 && mat < 1.5 ? 0.36 : rough);
      vec3 sbCenter = vec3(10.0, -14.0, 38.0);
      vec2 sbHalf = vec2(32.0, 24.0);
      float sBox = softboxSpec(vWorldPos, n, viewDir, sbCenter, sbHalf, specRough) * spec * mix(0.06, 1.0, shadow);

      vec3 sbLeftCenter = vec3(-24.0, 26.0, 32.0);
      vec2 sbLeftHalf = vec2(18.0, 24.0);
      float sLeft = softboxSpec(vWorldPos, n, viewDir, sbLeftCenter, sbLeftHalf, max(specRough, 0.34))
        * spec * (mat > 0.5 && mat < 1.5 ? 0.85 : 0.42) * mix(0.14, 1.0, shadow);

      vec3 hFront = normalize(L_FRONT + viewDir);
      float sGlint = pow(max(dot(n, hFront), 0.0), 48.0) * spec * (mat < 0.5 ? 0.38 : 0.08);

      litRgb += vec3(0.95, 0.97, 1.0) * (sBox + sLeft + sGlint) * edgeAo;
    }

    float nf = 1.0 - max(dot(n, viewDir), 0.0);
    float fresnel = pow(nf, 3.6);
    litRgb += vec3(0.70, 0.74, 0.82) * fresnel * (0.03 + spec * 0.08) * mix(0.18, 1.0, shadow);
    litRgb = litRgb / (1.0 + litRgb * 0.24);
  }

  if (uDay > 0.001) {
    // Out of doors: an open sky above, light off the ground below, one sun.
    vec3 paint = pow(base.rgb, vec3(1.7)) * 1.15;
    vec3 open = mix(vec3(0.08, 0.09, 0.05), vec3(0.30, 0.38, 0.50), hemi) * edgeAo * uAir;
    vec3 outdoor = paint * (open + vec3(2.5, 2.15, 1.65) * uSun * ndlKey * shadow);
    vec3 ray = reflect(-viewDir, n);
    float nf = 1.0 - max(dot(n, viewDir), 0.0);
    float nf2 = nf * nf;
    float edge = 0.04 + 0.5 * nf2 * nf2;
    outdoor += mix(vec3(0.06, 0.07, 0.04), vec3(0.34, 0.43, 0.55), smoothstep(-0.1, 0.35, ray.z)) * edge * spec * uAir;
    if (shadow > 0.001 && spec > 0.01) {
      outdoor += vec3(5.0, 4.4, 3.5) * uSun * pow(max(dot(ray, L_KEY), 0.0), 60.0) * spec * 0.35 * shadow;
    }
    outdoor = outdoor * (2.51 * outdoor + 0.03) / (outdoor * (2.43 * outdoor + 0.59) + 0.14);
    vec3 dayRgb = pow(clamp(outdoor, 0.0, 1.0), vec3(1.0 / 2.2));
    litRgb = uDay >= 0.999 ? dayRgb : mix(litRgb, dayRgb, uDay);
  }

  litRgb += (base.rgb * 0.5 + 0.06) * uGlow;
  gl_FragColor = vec4(mix(vec3(0.02745, 0.02745, 0.03137), litRgb, uReveal), base.a);
}
`;

function uploadBatch(
  gl: Gl,
  isWebGL2: boolean,
  loc: SceneLocations,
  data: BatchedMeshData
): GpuBatch {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.bytes, gl.STATIC_DRAW);

  let vao: WebGLVertexArrayObject | null = null;
  if (isWebGL2) {
    const gl2 = gl as WebGL2RenderingContext;
    vao = gl2.createVertexArray();
    gl2.bindVertexArray(vao);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, buffer);
    gl2.enableVertexAttribArray(loc.aPos);
    gl2.vertexAttribPointer(
      loc.aPos,
      3,
      gl2.FLOAT,
      false,
      BATCH_VERTEX_STRIDE,
      0
    );
    gl2.enableVertexAttribArray(loc.aNormal);
    gl2.vertexAttribPointer(
      loc.aNormal,
      3,
      gl2.FLOAT,
      false,
      BATCH_VERTEX_STRIDE,
      12
    );
    gl2.enableVertexAttribArray(loc.aUv);
    gl2.vertexAttribPointer(
      loc.aUv,
      2,
      gl2.FLOAT,
      false,
      BATCH_VERTEX_STRIDE,
      24
    );
    gl2.enableVertexAttribArray(loc.aMatColor);
    gl2.vertexAttribPointer(
      loc.aMatColor,
      4,
      gl2.UNSIGNED_BYTE,
      true,
      BATCH_VERTEX_STRIDE,
      32
    );
    gl2.enableVertexAttribArray(loc.aMatProps);
    gl2.vertexAttribPointer(
      loc.aMatProps,
      4,
      gl2.UNSIGNED_BYTE,
      false,
      BATCH_VERTEX_STRIDE,
      36
    );
    gl2.bindVertexArray(null);
  }
  return { buffer, vao, count: data.vertexCount };
}

function uploadShadowMesh(
  gl: Gl,
  isWebGL2: boolean,
  aPos: number,
  data: MeshData
): ShadowMesh {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.vertices, gl.STATIC_DRAW);
  let vao: WebGLVertexArrayObject | null = null;
  if (isWebGL2) {
    const gl2 = gl as WebGL2RenderingContext;
    vao = gl2.createVertexArray();
    gl2.bindVertexArray(vao);
    gl2.bindBuffer(gl2.ARRAY_BUFFER, buffer);
    gl2.enableVertexAttribArray(aPos);
    gl2.vertexAttribPointer(aPos, 3, gl2.FLOAT, false, 12, 0);
    gl2.bindVertexArray(null);
  }
  return { buffer, vao, count: data.vertexCount };
}

/**
 * Creates a shadow map framebuffer:
 * - On WebGL2: native depth-only `DEPTH_COMPONENT16` texture with hardware
 *   2x2 PCF (`COMPARE_REF_TO_TEXTURE`) and zero color attachment (67% less VRAM,
 *   2-4x faster depth-only ROP pass).
 * - On WebGL1: RGBA8-packed depth + 16-bit depth renderbuffer fallback.
 */
function createShadowTarget(
  gl: Gl,
  isWebGL2: boolean,
  size: number
): ShadowTarget {
  const map = gl.createTexture()!;
  const frame = gl.createFramebuffer()!;

  if (isWebGL2) {
    const gl2 = gl as WebGL2RenderingContext;
    gl2.bindTexture(gl2.TEXTURE_2D, map);
    gl2.texImage2D(
      gl2.TEXTURE_2D,
      0,
      gl2.DEPTH_COMPONENT16,
      size,
      size,
      0,
      gl2.DEPTH_COMPONENT,
      gl2.UNSIGNED_SHORT,
      null
    );
    gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_MIN_FILTER, gl2.LINEAR);
    gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_MAG_FILTER, gl2.LINEAR);
    gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_WRAP_S, gl2.CLAMP_TO_EDGE);
    gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_WRAP_T, gl2.CLAMP_TO_EDGE);
    gl2.texParameteri(
      gl2.TEXTURE_2D,
      gl2.TEXTURE_COMPARE_MODE,
      gl2.COMPARE_REF_TO_TEXTURE
    );
    gl2.texParameteri(gl2.TEXTURE_2D, gl2.TEXTURE_COMPARE_FUNC, gl2.LEQUAL);

    gl2.bindFramebuffer(gl2.FRAMEBUFFER, frame);
    gl2.framebufferTexture2D(
      gl2.FRAMEBUFFER,
      gl2.DEPTH_ATTACHMENT,
      gl2.TEXTURE_2D,
      map,
      0
    );
    gl2.drawBuffers([gl2.NONE]);
    gl2.readBuffer(gl2.NONE);
    const complete =
      gl2.checkFramebufferStatus(gl2.FRAMEBUFFER) === gl2.FRAMEBUFFER_COMPLETE;
    gl2.bindFramebuffer(gl2.FRAMEBUFFER, null);
    if (complete) {
      return {
        map,
        depth: null,
        frame,
        vp: createMat4(),
        isDepthOnly: true,
      };
    }
  }

  // WebGL1 fallback: RGBA8 packed depth.
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    size,
    size,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const depth = gl.createRenderbuffer()!;
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    map,
    0
  );
  gl.framebufferRenderbuffer(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.RENDERBUFFER,
    depth
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { map, depth, frame, vp: createMat4(), isDepthOnly: false };
}

/** How long the train takes to stop, and to get going again. */
const BRAKE_SECONDS = 2.8;
const START_SECONDS = 3.2;
const TUNNEL_MIDDLE = TUNNEL.from + TUNNEL.length / 2;
const DEG_TO_RAD = Math.PI / 180;
const CAR_BOUND_RADIUS = CAR.length * 0.62;
const CAR_BOUND_Z = CAR.lift + CAR.tall * 0.5;

// Precomputed coach hit-box faces for zero-allocation hover/click picking.
const PICK_HALF_L = CAR.length / 2;
const PICK_HALF_W = CAR.width / 2 + 0.08;
const PICK_TOP_Z = CAR.tall + CAR.lift;
const PICK_PANE_W = CAR.paneWidth;
const PICK_PANE_H = PICK_PANE_W * (9 / 16);
const PICK_BODY_FACES: readonly (readonly [number, number, number])[][] = [
  [
    [-PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, PICK_HALF_W, 0],
    [-PICK_HALF_L, PICK_HALF_W, 0],
  ],
  [
    [-PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, -PICK_HALF_W, 0],
    [-PICK_HALF_L, -PICK_HALF_W, 0],
  ],
  [
    [-PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
    [-PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
  ],
  [
    [PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
    [PICK_HALF_L, PICK_HALF_W, 0],
    [PICK_HALF_L, -PICK_HALF_W, 0],
  ],
  [
    [-PICK_HALF_L, -PICK_HALF_W, PICK_TOP_Z],
    [-PICK_HALF_L, PICK_HALF_W, PICK_TOP_Z],
    [-PICK_HALF_L, PICK_HALF_W, 0],
    [-PICK_HALF_L, -PICK_HALF_W, 0],
  ],
];

/** How deep in the tunnel a car is: 0 is out in the open, 1 is inside. */
function depthInTunnel(pt: TrackPoint) {
  if (pt.y > 1) return 0;
  const toMouth = TUNNEL.length / 2 - Math.abs(pt.x - TUNNEL_MIDDLE);
  return smooth(-3, 3.5, toMouth);
}

interface MutableCabinLight {
  sky: [number, number, number];
  sun: [number, number, number];
  sunDir: Colour;
  lamp: [number, number, number];
}

function mixLightInto(
  from: CabinLight,
  to: CabinLight,
  t: number,
  out: MutableCabinLight
) {
  out.sky[0] = from.sky[0] + (to.sky[0] - from.sky[0]) * t;
  out.sky[1] = from.sky[1] + (to.sky[1] - from.sky[1]) * t;
  out.sky[2] = from.sky[2] + (to.sky[2] - from.sky[2]) * t;
  out.sun[0] = from.sun[0] + (to.sun[0] - from.sun[0]) * t;
  out.sun[1] = from.sun[1] + (to.sun[1] - from.sun[1]) * t;
  out.sun[2] = from.sun[2] + (to.sun[2] - from.sun[2]) * t;
  out.sunDir = from.sunDir;
  out.lamp[0] = from.lamp[0] + (to.lamp[0] - from.lamp[0]) * t;
  out.lamp[1] = from.lamp[1] + (to.lamp[1] - from.lamp[1]) * t;
  out.lamp[2] = from.lamp[2] + (to.lamp[2] - from.lamp[2]) * t;
}

export class TrainRenderer {
  private canvas: HTMLCanvasElement;
  private gl: Gl;
  private isWebGL2: boolean;
  private profile: DeviceProfile;
  private shadowSize: number;

  private shadowProg: WebGLProgram;
  private sceneProg: WebGLProgram;

  private shLoc: ShadowLocations;
  private sLoc: SceneLocations;

  private batches: RendererBatches;
  private shadowBatches: ShadowBatches;
  private cabin: Cabin;
  private lands: LandscapeRenderer;
  private shadowTex: WebGLTexture | null;
  /** Sun shadows over the whole board, and sharper ones for your own coach. */
  private boardShadow: ShadowTarget;
  private seatShadow: ShadowTarget;
  private lastBoardShadowTime = -1;
  private lastSeatShadowTime = -1;
  private lastSeatShadowSlot = -1;
  private frameCounter = 0;
  private dirty = true;
  private lastRenderedTime = -1;
  private lastLandVersion = -1;

  private view = createView();
  private frustum = createFrustumPlanes();
  private cars: CarPose[] = Array.from({ length: 5 }, () => ({
    pt: { x: 0, y: 0, heading: 0 },
    cos: 1,
    sin: 0,
    mvp: createMat4(),
    visible: true,
    tunnelDepth: 0,
  }));
  private scratchTrack: TrackPoint = { x: 0, y: 0, heading: 0 };
  private scratchJolt: Jolt = { along: 0, across: 0, up: 0, roll: 0, nod: 0 };
  private scratchQuad = new Float32Array(12);
  private scratchOpenLight: MutableCabinLight = {
    sky: [0, 0, 0],
    sun: [0, 0, 0],
    sunDir: SUN_DIR,
    lamp: [0, 0, 0],
  };
  private scratchFinalLight: MutableCabinLight = {
    sky: [0, 0, 0],
    sun: [0, 0, 0],
    sunDir: SUN_DIR,
    lamp: [0, 0, 0],
  };

  private stage: Stage = "toy";
  /** The world outside, and the one the tunnel will open onto. */
  private world: World = STOPS[0];
  private next: World = STOPS[1];
  /** Called inside the tunnel, when the world outside has changed. */
  onWorldChange: ((index: number) => void) | null = null;
  /** Called when the pointer moves on or off the train, or the train under it. */
  onHoverChange: ((isOverTrain: boolean) => void) | null = null;
  private hoverPoint: Lean | null = null;
  private isOverTrain = false;
  /** How lit up each car is, from 0 to 1. The engine, slot 0, never is. */
  private glow = [0, 0, 0, 0, 0];
  private wasInside = false;
  private reducedMotion = false;
  private viewW = 1;
  private viewH = 1;
  private canvasLeft = 0;
  private canvasTop = 0;
  private rafId = 0;
  private lastNow = 0;
  private toyTimeSec = 0;
  private destroyed = false;

  private ridePlan: RidePlan | null = null;
  private rideStartMs = 0;
  private onRideDone: (() => void) | null = null;
  /** The window you got in through, and the turn the ride unwinds against. */
  private seat = { carIndex: 0, windowIndex: 1 };
  private swingEnd = 0;
  /** Where the pointer wants you to look, and where you are looking. */
  private leanTarget: Lean = { x: 0, y: 0 };
  private lean: Lean = { x: 0, y: 0 };
  /** Whether the train should stand still, and how far along it is: 1 is full speed. */
  private isHeld = false;
  private throttle = 1;
  /** Smoothed braking force, which leans you forward. */
  private pull = 0;
  private isDragging = false;
  /** Share of the screen's own resolution drawn, and how frames are going. */
  private sharpness = 1;
  private paceTime = 0;
  private paceFrames = 0;
  private firstPace = 0;
  private isPaceSettled = false;

  // Cached scene uniforms to eliminate redundant gl.uniform* calls per frame.
  private lastUseTex = -1;
  private lastGlow = -1;

  private resizeObserver: ResizeObserver;
  private motionQuery: MediaQueryList;
  private onMotionChange: () => void;
  private onVisibilityChange: () => void;
  private onContextLost: (e: Event) => void;
  private onScroll: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.profile = getDeviceProfile();
    this.shadowSize = this.profile.shadowSize;

    const opts: WebGLContextAttributes = {
      alpha: false,
      antialias: this.profile.antialias,
      depth: true,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    };
    const gl2 = canvas.getContext("webgl2", opts);
    const gl = gl2 ?? canvas.getContext("webgl", opts);
    if (!gl) throw new Error("WebGL unavailable");
    this.gl = gl;
    this.isWebGL2 = Boolean(gl2);

    const anisoExt =
      gl.getExtension("EXT_texture_filter_anisotropic") ??
      gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    const maxAniso = anisoExt
      ? Math.min(
          this.profile.maxAniso,
          (gl.getParameter(
            anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT
          ) as number) || 1
        )
      : 1;

    this.boardShadow = createShadowTarget(gl, this.isWebGL2, this.shadowSize);
    this.seatShadow = createShadowTarget(gl, this.isWebGL2, this.shadowSize);
    buildSunVP(this.boardShadow.vp, SUN_DIR, 42, 22, 0, 58, 44, 60);

    const programOpts: ProgramOptions = {
      isWebGL2: this.isWebGL2,
      profile: this.profile,
      hwShadow: this.boardShadow.isDepthOnly,
    };

    this.lands = new LandscapeRenderer(gl, programOpts, this.profile, maxAniso);
    this.shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS, programOpts);
    this.sceneProg = createProgram(gl, SCENE_VS, SCENE_FS, programOpts);

    this.shLoc = {
      aPos: gl.getAttribLocation(this.shadowProg, "aPos"),
      uLightVP: gl.getUniformLocation(this.shadowProg, "uLightVP"),
      uModelPos: gl.getUniformLocation(this.shadowProg, "uModelPos"),
      uRotZ: gl.getUniformLocation(this.shadowProg, "uRotZ"),
      uScale: gl.getUniformLocation(this.shadowProg, "uScale"),
    };
    this.sLoc = {
      aPos: gl.getAttribLocation(this.sceneProg, "aPos"),
      aNormal: gl.getAttribLocation(this.sceneProg, "aNormal"),
      aUv: gl.getAttribLocation(this.sceneProg, "aUv"),
      aMatColor: gl.getAttribLocation(this.sceneProg, "aMatColor"),
      aMatProps: gl.getAttribLocation(this.sceneProg, "aMatProps"),
      uMvp: gl.getUniformLocation(this.sceneProg, "uMvp"),
      uLightVP: gl.getUniformLocation(this.sceneProg, "uLightVP"),
      uModelPos: gl.getUniformLocation(this.sceneProg, "uModelPos"),
      uRotZ: gl.getUniformLocation(this.sceneProg, "uRotZ"),
      uCamPos: gl.getUniformLocation(this.sceneProg, "uCamPos"),
      uTex: gl.getUniformLocation(this.sceneProg, "uTex"),
      uShadowMap: gl.getUniformLocation(this.sceneProg, "uShadowMap"),
      uColor: gl.getUniformLocation(this.sceneProg, "uColor"),
      uUseTex: gl.getUniformLocation(this.sceneProg, "uUseTex"),
      uDay: gl.getUniformLocation(this.sceneProg, "uDay"),
      uSun: gl.getUniformLocation(this.sceneProg, "uSun"),
      uAir: gl.getUniformLocation(this.sceneProg, "uAir"),
      uReveal: gl.getUniformLocation(this.sceneProg, "uReveal"),
      uGlow: gl.getUniformLocation(this.sceneProg, "uGlow"),
    };

    const deck = buildDeckMeshes();
    const plinth = buildPlinthMeshes();
    const track = buildTrackMeshes();
    const tunnel = buildTunnelMeshes();
    const car = buildCarMeshes();

    // Merge multi-material groups into single-draw-call batched VAOs.
    this.batches = {
      board: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: plinth.rimBezel,
            r: 0.078,
            g: 0.08,
            b: 0.086,
            lit: true,
            mat: MAT_WOOD,
            spec: 0.64,
          },
          {
            mesh: plinth.baseSkirt,
            r: 0.032,
            g: 0.034,
            b: 0.038,
            lit: true,
            mat: MAT_WOOD,
            spec: 0.18,
          },
          {
            mesh: deck.trackTrough,
            r: 0.018,
            g: 0.02,
            b: 0.024,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.08,
          },
          {
            mesh: deck.centerDeck,
            r: 0.088,
            g: 0.092,
            b: 0.1,
            lit: true,
            mat: MAT_DECK,
            spec: 0.54,
          },
        ])
      ),
      track: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: track.sleepers,
            r: 0.075,
            g: 0.078,
            b: 0.084,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.14,
          },
          {
            mesh: track.tiePlates,
            r: 0.12,
            g: 0.13,
            b: 0.15,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.3,
          },
          {
            mesh: track.railSides,
            r: 0.15,
            g: 0.165,
            b: 0.19,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.32,
          },
          {
            mesh: track.railTop,
            r: 0.24,
            g: 0.26,
            b: 0.29,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.46,
          },
        ])
      ),
      tunnel: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: tunnel.darkVault,
            r: 0.015,
            g: 0.017,
            b: 0.02,
            lit: false,
            mat: MAT_VAULT,
            spec: 0,
          },
          {
            mesh: tunnel.shell,
            r: 0.145,
            g: 0.15,
            b: 0.162,
            lit: true,
            mat: MAT_POWDER,
            spec: 1.02,
          },
          {
            mesh: tunnel.centerBand,
            r: 0.74,
            g: 0.15,
            b: 0.12,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.52,
          },
        ])
      ),
      engine: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.carChassis,
            r: 0.09,
            g: 0.098,
            b: 0.112,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.26,
          },
          {
            mesh: car.carWheels,
            r: 0.13,
            g: 0.14,
            b: 0.16,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.64,
          },
          {
            mesh: car.carWheelHubs,
            r: 0.8,
            g: 0.83,
            b: 0.88,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 1.15,
          },
          {
            mesh: car.engineBody,
            r: 0.11,
            g: 0.35,
            b: 0.46,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.66,
          },
          {
            mesh: car.engineWhiteTrim,
            r: 0.92,
            g: 0.93,
            b: 0.95,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.42,
          },
          {
            mesh: car.engineDarkDetails,
            r: 0.055,
            g: 0.06,
            b: 0.072,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.2,
          },
          {
            mesh: car.engineRedBadge,
            r: 0.8,
            g: 0.18,
            b: 0.14,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.36,
          },
          {
            mesh: car.engineCowcatcher,
            r: 0.48,
            g: 0.51,
            b: 0.56,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.92,
          },
          {
            mesh: car.engineHeadlights,
            r: 1.0,
            g: 0.95,
            b: 0.8,
            lit: false,
            mat: MAT_SMOOTH,
            spec: 0,
          },
        ])
      ),
      coach: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.carChassis,
            r: 0.09,
            g: 0.098,
            b: 0.112,
            lit: true,
            mat: MAT_POWDER,
            spec: 0.26,
          },
          {
            mesh: car.carWheels,
            r: 0.13,
            g: 0.14,
            b: 0.16,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.64,
          },
          {
            mesh: car.carWheelHubs,
            r: 0.8,
            g: 0.83,
            b: 0.88,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 1.15,
          },
          {
            mesh: car.coachBody,
            r: 1,
            g: 1,
            b: 1,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.7,
            tintable: true,
          },
          {
            mesh: car.coachWhiteTrim,
            r: 0.93,
            g: 0.94,
            b: 0.96,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.44,
          },
          {
            mesh: car.coachRoofGlass,
            r: 0.09,
            g: 0.11,
            b: 0.14,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.8,
          },
        ])
      ),
      // Leaner coach exterior when seated inside it (skips hidden underbody & roof glass).
      coachSeat: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.coachBody,
            r: 1,
            g: 1,
            b: 1,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.7,
            tintable: true,
          },
          {
            mesh: car.coachWhiteTrim,
            r: 0.93,
            g: 0.94,
            b: 0.96,
            lit: true,
            mat: MAT_SMOOTH,
            spec: 0.44,
          },
        ])
      ),
      carShadow: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.shadow,
            r: 1,
            g: 1,
            b: 1,
            lit: false,
            mat: MAT_SMOOTH,
            spec: 0,
          },
        ])
      ),
      coachGlassAll: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.coachGlassAll,
            r: 0.07,
            g: 0.1,
            b: 0.14,
            lit: false,
            mat: MAT_GLASS,
            spec: 0,
          },
        ])
      ),
      engineGlass: uploadBatch(
        gl,
        this.isWebGL2,
        this.sLoc,
        mergeSceneBatch([
          {
            mesh: car.engineGlass,
            r: 0.07,
            g: 0.11,
            b: 0.15,
            lit: false,
            mat: MAT_GLASS,
            spec: 0,
          },
        ])
      ),
    };

    // Compact position-only (12 bytes/vert) shadow caster batches.
    this.shadowBatches = {
      staticAll: uploadShadowMesh(
        gl,
        this.isWebGL2,
        this.shLoc.aPos,
        mergeShadowBatch([
          tunnel.shell,
          tunnel.darkVault,
          tunnel.centerBand,
          track.sleepers,
          track.railSides,
          track.railTop,
        ])
      ),
      tunnelOnly: uploadShadowMesh(
        gl,
        this.isWebGL2,
        this.shLoc.aPos,
        mergeShadowBatch([tunnel.shell, tunnel.darkVault, tunnel.centerBand])
      ),
      engine: uploadShadowMesh(
        gl,
        this.isWebGL2,
        this.shLoc.aPos,
        mergeShadowBatch([
          car.carChassis,
          car.carWheels,
          car.engineBody,
          car.engineCowcatcher,
        ])
      ),
      coach: uploadShadowMesh(
        gl,
        this.isWebGL2,
        this.shLoc.aPos,
        mergeShadowBatch([car.carChassis, car.carWheels, car.coachBody])
      ),
    };

    this.shadowTex = uploadTexture(gl, this.isWebGL2, bakeShadowCanvas(), {
      repeats: false,
      mipmaps: true,
      maxAniso: 1,
    });

    this.cabin = new Cabin(gl, programOpts, this.profile);
    void this.cabin.ready.then(() => {
      this.lastSeatShadowTime = -1;
      this.dirty = true;
    });

    this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.reducedMotion = this.motionQuery.matches;
    this.onMotionChange = () => {
      this.reducedMotion = this.motionQuery.matches;
    };
    this.motionQuery.addEventListener("change", this.onMotionChange);

    this.onVisibilityChange = () => {
      if (document.hidden) {
        this.stopLoop();
      } else if (!this.destroyed) {
        this.lastNow = performance.now();
        this.startLoop();
      }
    };
    document.addEventListener("visibilitychange", this.onVisibilityChange);

    this.onContextLost = (e: Event) => {
      e.preventDefault();
      this.stopLoop();
    };
    canvas.addEventListener("webglcontextlost", this.onContextLost);

    this.onScroll = () => this.updateCanvasRect();
    window.addEventListener("scroll", this.onScroll, { passive: true });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.lastNow = performance.now();
    this.startLoop();
  }

  private updateCanvasRect() {
    const rect = this.canvas.getBoundingClientRect();
    this.canvasLeft = rect.left;
    this.canvasTop = rect.top;
    return rect;
  }

  private resize() {
    const rect = this.updateCanvasRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr =
      Math.min(window.devicePixelRatio || 1, this.profile.dprCap) *
      this.sharpness;
    this.viewW = w;
    this.viewH = h;
    const bw = Math.max(1, Math.round(w * dpr));
    const bh = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    this.gl.viewport(0, 0, bw, bh);
    this.dirty = true;
  }

  restoreState(stage: Stage) {
    this.stage = stage === "moving" ? "toy" : stage;
    this.dirty = true;
  }

  /** Chooses the world the next tunnel opens onto. */
  setNext(index: number) {
    this.next = STOPS[index];
    const { id, land } = this.next;
    if (land) void this.lands.load(id, land);
    this.lands.keepOnly([this.world.id, id]);
  }

  /** Frees all loaded landscape textures/buffers (called when returning to toy view). */
  releaseWorlds() {
    this.lands.keepOnly([]);
  }

  /**
   * Swaps the world while the car you are in is deep in the tunnel, where
   * neither end can be seen. If the next world has not arrived yet, this one
   * stays for another lap.
   */
  private passThroughTunnel(car: TrackPoint) {
    const isInside = car.y < 1 && Math.abs(car.x - TUNNEL_MIDDLE) < 3.2;
    const isEntering = isInside && !this.wasInside;
    this.wasInside = isInside;
    if (!isEntering || this.stage !== "inside" || this.next === this.world) {
      return;
    }
    if (this.next.land && !this.lands.isReady(this.next.id)) return;
    this.world = this.next;
    this.onWorldChange?.(STOPS.findIndex(({ id }) => id === this.world.id));
  }

  /** Gets on or off. Settles when the camera arrives. */
  startRide(
    direction: "in" | "out",
    carIndex: number,
    windowIndex: number
  ): Promise<void> {
    this.onRideDone?.();
    this.onRideDone = null;
    const now = this.carProgress(carIndex + 1);
    const durationSec = this.reducedMotion
      ? 0.22
      : direction === "in"
        ? rideSeconds(now, LAP_SECONDS)
        : 1.9;
    const moved =
      direction === "in" && !this.reducedMotion ? durationSec / LAP_SECONDS : 0;
    this.seat = { carIndex, windowIndex };
    this.swingEnd = swingEndOf(now + moved);
    this.ridePlan = { direction, carIndex, windowIndex, durationSec };
    this.rideStartMs = performance.now();
    this.stage = "moving";
    this.isHeld = false;
    this.leanTarget.x = 0;
    this.leanTarget.y = 0;
    this.dirty = true;

    return new Promise((resolve) => {
      this.onRideDone = () => {
        this.ridePlan = null;
        this.stage = direction === "in" ? "inside" : "toy";
        // Stepping off always leads back to the bare board and frees landscape VRAM.
        if (direction === "out") {
          this.world = STOPS[0];
          this.lands.keepOnly([]);
        }
        resolve();
      };
    });
  }

  private carProgress(slot: number): number {
    const leadSec = (4 - slot) * CAR_GAP_SECONDS;
    return ((((this.toyTimeSec + leadSec) / LAP_SECONDS) % 1) + 1) % 1;
  }

  /** Zero-allocation hover/click picking using cached canvas coordinates & car matrices. */
  pickToy(clientX: number, clientY: number): PickResult | null {
    if (this.stage !== "toy") return null;
    const px = clientX - this.canvasLeft;
    const py = clientY - this.canvasTop;
    const q = this.scratchQuad;
    const viewW = this.viewW;
    const viewH = this.viewH;

    let bestWinCar = -1;
    let bestWinIdx = -1;
    let bestWinZ = Number.POSITIVE_INFINITY;
    let bestBodyCar = -1;
    let bestBodyZ = Number.POSITIVE_INFINITY;

    for (let slot = 0; slot < 5; slot++) {
      const mvp = this.cars[slot].mvp;
      const passengerCar = slot > 0 ? slot - 1 : 0;

      if (slot > 0) {
        for (let sIdx = 0; sIdx < 2; sIdx++) {
          const ySide = (sIdx === 0 ? 1 : -1) * (CAR.width / 2 + 0.082);
          for (let w = 0; w < 3; w++) {
            const cx = (CAR.paneCentres[w] - 0.5) * CAR.length;
            const x0 = cx - PICK_PANE_W * 0.5;
            const x1 = cx + PICK_PANE_W * 0.5;
            const z0 = CAR.paneHeight - PICK_PANE_H * 0.5;
            const z1 = CAR.paneHeight + PICK_PANE_H * 0.5;
            if (
              projectToScreenInto(mvp, x0, ySide, z1, viewW, viewH, q, 0) &&
              projectToScreenInto(mvp, x1, ySide, z1, viewW, viewH, q, 3) &&
              projectToScreenInto(mvp, x1, ySide, z0, viewW, viewH, q, 6) &&
              projectToScreenInto(mvp, x0, ySide, z0, viewW, viewH, q, 9) &&
              pointInProjectedQuad(px, py, q)
            ) {
              const avgZ = (q[2] + q[5] + q[8] + q[11]) * 0.25;
              if (avgZ < bestWinZ) {
                bestWinZ = avgZ;
                bestWinCar = passengerCar;
                bestWinIdx = w;
              }
            }
          }
        }
      }

      for (let fi = 0; fi < PICK_BODY_FACES.length; fi++) {
        const f = PICK_BODY_FACES[fi];
        if (
          projectToScreenInto(
            mvp,
            f[0][0],
            f[0][1],
            f[0][2],
            viewW,
            viewH,
            q,
            0
          ) &&
          projectToScreenInto(
            mvp,
            f[1][0],
            f[1][1],
            f[1][2],
            viewW,
            viewH,
            q,
            3
          ) &&
          projectToScreenInto(
            mvp,
            f[2][0],
            f[2][1],
            f[2][2],
            viewW,
            viewH,
            q,
            6
          ) &&
          projectToScreenInto(
            mvp,
            f[3][0],
            f[3][1],
            f[3][2],
            viewW,
            viewH,
            q,
            9
          ) &&
          pointInProjectedQuad(px, py, q)
        ) {
          const avgZ = (q[2] + q[5] + q[8] + q[11]) * 0.25;
          if (avgZ < bestBodyZ) {
            bestBodyZ = avgZ;
            bestBodyCar = passengerCar;
          }
        }
      }
    }

    if (bestWinCar >= 0) {
      return { carIndex: bestWinCar, windowIndex: bestWinIdx };
    }
    if (bestBodyCar >= 0) {
      return { carIndex: bestBodyCar, windowIndex: 1 };
    }
    return null;
  }

  /** Where the mouse is on the page, or null when it is elsewhere. */
  setHoverPoint(point: Lean | null) {
    if (point) {
      if (this.hoverPoint) {
        this.hoverPoint.x = point.x;
        this.hoverPoint.y = point.y;
      } else {
        this.hoverPoint = { x: point.x, y: point.y };
      }
    } else {
      this.hoverPoint = null;
    }
  }

  /**
   * Lights up the car a click would get you into. Skips all work when there is
   * no pointer and no active glow (e.g. on phones or while seated).
   */
  private updateHover(dt: number) {
    const point = this.stage === "toy" ? this.hoverPoint : null;
    if (
      !point &&
      !this.isOverTrain &&
      this.glow[1] === 0 &&
      this.glow[2] === 0 &&
      this.glow[3] === 0 &&
      this.glow[4] === 0
    ) {
      return;
    }
    const hit = point ? this.pickToy(point.x, point.y) : null;
    const lit = hit ? hit.carIndex + 1 : 0;
    const k = 1 - Math.exp(-dt * 14);
    for (let slot = 1; slot < 5; slot++) {
      const target = slot === lit ? 1 : 0;
      const next = this.glow[slot] + (target - this.glow[slot]) * k;
      this.glow[slot] = Math.abs(next - target) < 0.002 ? target : next;
    }
    const over = Boolean(hit);
    if (this.isOverTrain === over) return;
    this.isOverTrain = over;
    this.onHoverChange?.(this.isOverTrain);
  }

  /** Looks towards the pointer. */
  lookTowards(clientX: number, clientY: number) {
    const across = (clientX - this.canvasLeft) / Math.max(1, this.viewW);
    const down = (clientY - this.canvasTop) / Math.max(1, this.viewH);
    this.leanTarget.x = Math.min(1, Math.max(-1, across * 2 - 1));
    this.leanTarget.y = Math.min(1, Math.max(-1, down * 2 - 1));
    this.dirty = true;
  }

  /** Drags the view along with a finger. Distances are in CSS pixels. */
  lookBy(dx: number, dy: number) {
    const { across, turn } = seatedView(this.viewW, this.viewH);
    const nx = this.leanTarget.x - ((dx / this.viewW) * 2 * across) / turn;
    const ny = this.leanTarget.y - (dy / this.viewH) * 3;
    this.leanTarget.x = Math.min(1, Math.max(-1, nx));
    this.leanTarget.y = Math.min(1, Math.max(-1, ny));
    this.dirty = true;
  }

  /** Brakes to a stand, or sets off again. */
  setHeld(isHeld: boolean) {
    this.isHeld = isHeld;
    this.dirty = true;
  }

  /**
   * Moves the throttle on and gives back the speed, 0 to 1. Asked to stop too
   * near the tunnel, the train runs on and stops once it is out in the open.
   */
  private drive(dt: number) {
    const braking = BRAKE_SECONDS / 2 / LAP_SECONDS;
    const stop = pointOnTrackInto(
      this.carProgress(this.seat.carIndex + 1) + braking,
      this.scratchTrack
    );
    const isBlind =
      stop.y < 1 && Math.abs(stop.x - TUNNEL_MIDDLE) < TUNNEL.length * 0.85;
    const isStopping = this.isHeld && (this.throttle < 1 || !isBlind);
    const change = isStopping ? -dt / BRAKE_SECONDS : dt / START_SECONDS;
    this.throttle = Math.min(1, Math.max(0, this.throttle + change));
    return smooth(0, 1, this.throttle);
  }

  setDragging(isDragging: boolean) {
    this.isDragging = isDragging;
  }

  private startLoop() {
    if (this.rafId || this.destroyed) return;
    const tick = (now: number) => {
      if (this.destroyed) return;
      this.rafId = requestAnimationFrame(tick);
      this.frame(now);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  /**
   * On constrained devices that cannot keep 60fps, steps internal resolution
   * down to protect responsiveness. If lowering resolution does not help
   * (e.g. a 30fps battery saver), restores full sharpness.
   */
  private keepPace(seconds: number) {
    if (this.profile.tier === "high" || this.isPaceSettled || seconds > 0.12) {
      return;
    }
    this.paceTime += seconds;
    this.paceFrames++;
    if (this.paceFrames < 60) return;
    const average = this.paceTime / this.paceFrames;
    this.paceTime = 0;
    this.paceFrames = 0;
    if (average < 0.021) return;
    if (this.sharpness === 1) {
      this.firstPace = average;
      this.sharpness = 0.82;
    } else if (this.sharpness === 0.82) {
      this.sharpness = 0.68;
    } else {
      this.isPaceSettled = true;
      if (average < this.firstPace * 0.9) return;
      this.sharpness = 1;
    }
    this.resize();
  }

  private frame(now: number) {
    this.keepPace((now - this.lastNow) / 1000);
    const dt = Math.min(0.1, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    const before = smooth(0, 1, this.throttle);
    const speed = this.reducedMotion ? 0 : this.drive(dt);
    this.toyTimeSec += dt * speed;
    const pull = dt > 0 ? (before - speed) / dt : 0;
    this.pull += (pull - this.pull) * (1 - Math.exp(-dt * 6));
    const jolt =
      this.reducedMotion || this.stage === "toy"
        ? STILL
        : railMotionInto(this.toyTimeSec, speed, this.pull, this.scratchJolt);

    const plan = this.ridePlan;
    const elapsedSec = plan
      ? Math.min(plan.durationSec, (now - this.rideStartMs) / 1000)
      : 0;
    const zoom = plan
      ? rideZoom(plan, elapsedSec)
      : this.stage === "inside"
        ? 1
        : 0;

    const still = this.reducedMotion || this.stage !== "inside";
    const k = 1 - Math.exp(-dt * (this.isDragging ? 22 : 5));
    const tx = still ? 0 : this.leanTarget.x;
    const ty = still ? 0 : this.leanTarget.y;
    const prevLeanX = this.lean.x;
    const prevLeanY = this.lean.y;
    this.lean.x += (tx - this.lean.x) * k;
    this.lean.y += (ty - this.lean.y) * k;
    if (Math.abs(tx - this.lean.x) < 0.0001) this.lean.x = tx;
    if (Math.abs(ty - this.lean.y) < 0.0001) this.lean.y = ty;

    const landVer = this.lands.readyVersion;
    const leanMoved = this.lean.x !== prevLeanX || this.lean.y !== prevLeanY;
    const timeMoved = this.toyTimeSec !== this.lastRenderedTime;
    const pullActive = Math.abs(this.pull) > 0.0005;
    const hoverActive =
      this.stage === "toy" &&
      (this.hoverPoint !== null ||
        this.glow[1] > 0 ||
        this.glow[2] > 0 ||
        this.glow[3] > 0 ||
        this.glow[4] > 0);

    // Zero-GPU idle skip when train is paused and camera/assets are settled:
    // WebGL keeps the last composited drawing buffer untouched at 0% GPU cost!
    const shadowsCaughtUp =
      this.lastBoardShadowTime === this.toyTimeSec &&
      (zoom <= 0.3 || this.lastSeatShadowTime === this.toyTimeSec);
    if (
      !this.dirty &&
      !plan &&
      !timeMoved &&
      !leanMoved &&
      !pullActive &&
      !hoverActive &&
      shadowsCaughtUp &&
      landVer === this.lastLandVersion
    ) {
      return;
    }

    this.dirty = false;
    this.lastRenderedTime = this.toyTimeSec;
    this.lastLandVersion = landVer;
    this.frameCounter++;

    const slot = this.seat.carIndex + 1;
    const seatProgress = this.carProgress(slot);
    // Precompute all 5 car track poses ONCE per frame (zero allocations).
    for (let s = 0; s < 5; s++) {
      const c = this.cars[s];
      pointOnTrackInto(this.carProgress(s), c.pt);
      const rad = c.pt.heading * DEG_TO_RAD;
      c.cos = Math.cos(rad);
      c.sin = Math.sin(rad);
      c.tunnelDepth = depthInTunnel(c.pt);
    }
    const car = this.cars[slot].pt;
    if (this.stage === "inside") this.swingEnd = swingEndOf(seatProgress);
    this.passThroughTunnel(car);

    updateView(
      this.view,
      zoom,
      car,
      this.seat.windowIndex,
      this.swingEnd,
      this.lean,
      jolt,
      this.viewW,
      this.viewH
    );
    extractFrustumPlanes(this.frustum, this.view.vp);

    // Precompute car MVP matrices & frustum visibility ONCE per frame.
    const vp = this.view.vp;
    for (let s = 0; s < 5; s++) {
      const c = this.cars[s];
      c.visible = frustumIntersectsSphere(
        this.frustum,
        c.pt.x,
        c.pt.y,
        CAR_BOUND_Z,
        CAR_BOUND_RADIUS
      );
      if (c.visible || this.stage === "toy") {
        copyMat4(c.mvp, vp);
        translateMat4(c.mvp, c.mvp, c.pt.x, c.pt.y, 0);
        rotateZCosSinMat4(c.mvp, c.mvp, c.cos, c.sin);
      }
    }

    this.updateHover(dt);

    // Shadow maps: skip when stationary, and on 4GB Android phones stagger
    // boardShadow (even frames) & seatShadow (odd frames) so a single frame
    // never pays for two shadow passes back-to-back.
    const isLow = this.profile.tier === "low";
    const needBoard =
      this.toyTimeSec !== this.lastBoardShadowTime &&
      (!isLow || !timeMoved || zoom <= 0.3 || (this.frameCounter & 1) === 0);
    if (needBoard) {
      this.renderBoardShadowMap();
      this.lastBoardShadowTime = this.toyTimeSec;
    }
    const cabinSun = this.world.cabin.sun;
    const hasSun = cabinSun[0] + cabinSun[1] + cabinSun[2] > 0.001;
    const needSeat =
      zoom > 0.3 &&
      hasSun &&
      this.cars[slot].tunnelDepth < 0.99 &&
      (this.toyTimeSec !== this.lastSeatShadowTime ||
        slot !== this.lastSeatShadowSlot) &&
      (!isLow ||
        !timeMoved ||
        this.lastSeatShadowSlot !== slot ||
        (this.frameCounter & 1) === 1);
    if (needSeat) {
      buildSunVP(this.seatShadow.vp, SUN_DIR, car.x, car.y, 3.4, 8, 8, 18);
      this.renderSeatShadowMap(slot);
      this.lastSeatShadowTime = this.toyTimeSec;
      this.lastSeatShadowSlot = slot;
    }

    // Pure `#070708` background matching every other playground experiment.
    const gl = this.gl;
    gl.clearColor(0.02745, 0.02745, 0.03137, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawScene(slot, 1 - tunnelCutaway(car, zoom));

    if (plan && elapsedSec >= plan.durationSec && this.onRideDone) {
      const done = this.onRideDone;
      this.onRideDone = null;
      done();
    }
  }

  private drawShadowMesh(mesh: ShadowMesh) {
    const gl = this.gl;
    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
      return;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
    gl.enableVertexAttribArray(this.shLoc.aPos);
    gl.vertexAttribPointer(this.shLoc.aPos, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  private beginShadowPass(target: ShadowTarget) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.frame);
    gl.viewport(0, 0, this.shadowSize, this.shadowSize);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    if (target.isDepthOnly) {
      gl.colorMask(false, false, false, false);
      gl.clear(gl.DEPTH_BUFFER_BIT);
    } else {
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    }
    gl.useProgram(this.shadowProg);
    if (!this.isWebGL2) {
      const { aNormal, aUv, aMatColor, aMatProps } = this.sLoc;
      const shPos = this.shLoc.aPos;
      if (aNormal >= 0 && aNormal !== shPos) {
        gl.disableVertexAttribArray(aNormal);
      }
      if (aUv >= 0 && aUv !== shPos) gl.disableVertexAttribArray(aUv);
      if (aMatColor >= 0 && aMatColor !== shPos) {
        gl.disableVertexAttribArray(aMatColor);
      }
      if (aMatProps >= 0 && aMatProps !== shPos) {
        gl.disableVertexAttribArray(aMatProps);
      }
    }
    gl.uniformMatrix4fv(this.shLoc.uLightVP, false, target.vp);
  }

  private endShadowPass(target: ShadowTarget) {
    const gl = this.gl;
    if (this.isWebGL2) (gl as WebGL2RenderingContext).bindVertexArray(null);
    if (target.isDepthOnly) gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Renders moving board-wide shadows (6 batched draw calls instead of 22). */
  private renderBoardShadowMap() {
    const gl = this.gl;
    this.beginShadowPass(this.boardShadow);

    // 1 draw call for all static casters (tunnel + sleepers + rails).
    gl.uniform2f(this.shLoc.uModelPos, 0, 0);
    gl.uniform2f(this.shLoc.uRotZ, 1, 0);
    gl.uniform3f(this.shLoc.uScale, 1, 1, 1);
    this.drawShadowMesh(this.shadowBatches.staticAll);

    // 5 batched draw calls for engine + 4 coaches.
    for (let slot = 0; slot < 5; slot++) {
      const c = this.cars[slot];
      gl.uniform2f(this.shLoc.uModelPos, c.pt.x, c.pt.y);
      gl.uniform2f(this.shLoc.uRotZ, c.cos, c.sin);
      this.drawShadowMesh(
        slot === 0 ? this.shadowBatches.engine : this.shadowBatches.coach
      );
    }

    this.endShadowPass(this.boardShadow);
  }

  /**
   * Renders crisp local shadows strictly for the seated coach's 8x8 frustum
   * (2-3 draw calls instead of 26!).
   */
  private renderSeatShadowMap(seatSlot: number) {
    const gl = this.gl;
    this.beginShadowPass(this.seatShadow);
    const c = this.cars[seatSlot];

    // Only draw the tunnel into seatShadow if the coach is actually near it.
    if (
      c.pt.y < 14 &&
      c.pt.x > TUNNEL.from - 18 &&
      c.pt.x < TUNNEL.from + TUNNEL.length + 18
    ) {
      gl.uniform2f(this.shLoc.uModelPos, 0, 0);
      gl.uniform2f(this.shLoc.uRotZ, 1, 0);
      gl.uniform3f(this.shLoc.uScale, 1, 1, 1);
      this.drawShadowMesh(this.shadowBatches.tunnelOnly);
    }

    // Draw ONLY the seated coach shell + its instanced cabin interior!
    gl.uniform2f(this.shLoc.uModelPos, c.pt.x, c.pt.y);
    gl.uniform2f(this.shLoc.uRotZ, c.cos, c.sin);
    gl.uniform3f(this.shLoc.uScale, 1, 1, 1);
    this.drawShadowMesh(this.shadowBatches.coach);
    this.cabin.drawShadow(this.shLoc.aPos, this.shLoc.uScale);

    this.endShadowPass(this.seatShadow);
  }

  private drawBatch(
    batch: GpuBatch,
    mvp: Mat4,
    r: number,
    g: number,
    b: number,
    a: number,
    tex: WebGLTexture | null = null
  ) {
    const gl = this.gl;
    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(batch.vao);
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, batch.buffer);
      gl.enableVertexAttribArray(this.sLoc.aPos);
      gl.vertexAttribPointer(
        this.sLoc.aPos,
        3,
        gl.FLOAT,
        false,
        BATCH_VERTEX_STRIDE,
        0
      );
      gl.enableVertexAttribArray(this.sLoc.aNormal);
      gl.vertexAttribPointer(
        this.sLoc.aNormal,
        3,
        gl.FLOAT,
        false,
        BATCH_VERTEX_STRIDE,
        12
      );
      gl.enableVertexAttribArray(this.sLoc.aUv);
      gl.vertexAttribPointer(
        this.sLoc.aUv,
        2,
        gl.FLOAT,
        false,
        BATCH_VERTEX_STRIDE,
        24
      );
      gl.enableVertexAttribArray(this.sLoc.aMatColor);
      gl.vertexAttribPointer(
        this.sLoc.aMatColor,
        4,
        gl.UNSIGNED_BYTE,
        true,
        BATCH_VERTEX_STRIDE,
        32
      );
      gl.enableVertexAttribArray(this.sLoc.aMatProps);
      gl.vertexAttribPointer(
        this.sLoc.aMatProps,
        4,
        gl.UNSIGNED_BYTE,
        false,
        BATCH_VERTEX_STRIDE,
        36
      );
    }
    gl.uniformMatrix4fv(this.sLoc.uMvp, false, mvp);
    gl.uniform4f(this.sLoc.uColor, r, g, b, a);
    const useTex = tex ? 1 : 0;
    if (useTex !== this.lastUseTex) {
      gl.uniform1f(this.sLoc.uUseTex, useTex);
      this.lastUseTex = useTex;
    }
    if (tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(this.sLoc.uTex, 0);
    }
    gl.drawArrays(gl.TRIANGLES, 0, batch.count);
  }

  private setGlow(v: number) {
    if (v !== this.lastGlow) {
      this.gl.uniform1f(this.sLoc.uGlow, v);
      this.lastGlow = v;
    }
  }

  private bindSceneProgram(
    eye: readonly [number, number, number],
    outdoors: World["outdoors"],
    show: number,
    board: number
  ) {
    const gl = this.gl;
    gl.useProgram(this.sceneProg);
    this.lastUseTex = -1;
    this.lastGlow = -1;
    gl.uniform1f(this.sLoc.uDay, outdoors ? show : 0);
    if (outdoors) {
      gl.uniform3f(
        this.sLoc.uSun,
        outdoors.sun[0],
        outdoors.sun[1],
        outdoors.sun[2]
      );
      gl.uniform3f(
        this.sLoc.uAir,
        outdoors.air[0],
        outdoors.air[1],
        outdoors.air[2]
      );
    }
    gl.uniform1f(this.sLoc.uReveal, board);
    this.setGlow(0);
    gl.uniformMatrix4fv(this.sLoc.uLightVP, false, this.boardShadow.vp);
    gl.uniform3f(this.sLoc.uCamPos, eye[0], eye[1], eye[2]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.boardShadow.map);
    gl.uniform1i(this.sLoc.uShadowMap, 1);
  }

  /**
   * Draws everything strictly Front-to-Back for maximum hardware Early-Z
   * rejection, culling off-screen cars and landscape sectors.
   */
  private drawScene(seatSlot: number, tunnelAlpha: number) {
    const gl = this.gl;
    const { vp, eye, zoom } = this.view;
    const { id, land, outdoors, cabin } = this.world;
    const show = land ? smooth(0.62, 0.9, zoom) : 0;
    const board = land ? 1 - smooth(0.3, 0.6, zoom) : 1;
    const studio = STOPS[0].cabin;
    const openT = land ? show : 1;
    mixLightInto(studio, cabin, openT, this.scratchOpenLight);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    // 1. FRONT-TO-BACK: When seated or zooming in, draw the seated cabin FIRST!
    // It fills ~60% of the depth buffer so landscape, sky, and distant geometry
    // behind the walls/seats are rejected by hardware Early-Z.
    const drawSeatedFirst = zoom > 0.3;
    if (drawSeatedFirst && this.cabin.begin(eye)) {
      const c = this.cars[seatSlot];
      mixLightInto(
        this.scratchOpenLight,
        TUNNEL_CABIN,
        c.tunnelDepth,
        this.scratchFinalLight
      );
      this.cabin.draw(
        c.mvp,
        c.pt,
        c.cos,
        c.sin,
        this.scratchFinalLight,
        this.seatShadow,
        true
      );
      this.cabin.end();
    }

    // 2. Opaque scene geometry: visible train cars -> board -> track -> tunnel.
    this.bindSceneProgram(eye, outdoors, show, 1);

    for (let slot = 0; slot < 5; slot++) {
      const c = this.cars[slot];
      if (!c.visible) continue;
      gl.uniform2f(this.sLoc.uModelPos, c.pt.x, c.pt.y);
      gl.uniform2f(this.sLoc.uRotZ, c.cos, c.sin);
      this.setGlow(this.glow[slot]);

      if (slot === 0) {
        this.drawBatch(this.batches.engine, c.mvp, 1, 1, 1, 1);
      } else {
        const [br, bg, bb] = COACH_PALETTE[slot - 1].body;
        const batch =
          slot === seatSlot && zoom > 0.85
            ? this.batches.coachSeat
            : this.batches.coach;
        this.drawBatch(batch, c.mvp, br, bg, bb, 1);
      }
    }

    this.setGlow(0);
    gl.uniform2f(this.sLoc.uModelPos, 0, 0);
    gl.uniform2f(this.sLoc.uRotZ, 1, 0);

    if (board > 0) {
      gl.uniform1f(this.sLoc.uReveal, board);
      this.drawBatch(this.batches.board, vp, 1, 1, 1, 1);
      gl.uniform1f(this.sLoc.uReveal, 1);
    }

    this.drawBatch(this.batches.track, vp, 1, 1, 1, 1);
    const tunnelVisible = frustumIntersectsAABB(
      this.frustum,
      TUNNEL.from - 3,
      -6,
      -1,
      TUNNEL.from + TUNNEL.length + 3,
      6,
      12
    );
    if (tunnelAlpha >= 1 && tunnelVisible) {
      this.drawBatch(this.batches.tunnel, vp, 1, 1, 1, 1);
    }

    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(null);
    }

    // 3. Remaining visible cabins (distant coaches use 1-draw-call instanced simple LOD;
    //    on low-RAM phones skip other coaches' interiors while seated in your own coach).
    const skipOtherCabins = this.profile.tier === "low" && zoom > 0.85;
    let anyOtherCabin = false;
    if (!skipOtherCabins) {
      for (let slot = 1; slot < 5; slot++) {
        if (drawSeatedFirst && slot === seatSlot) continue;
        if (this.cars[slot].visible) {
          anyOtherCabin = true;
          break;
        }
      }
    }
    if (anyOtherCabin && this.cabin.begin(eye)) {
      for (let slot = 1; slot < 5; slot++) {
        if (drawSeatedFirst && slot === seatSlot) continue;
        const c = this.cars[slot];
        if (!c.visible) continue;
        mixLightInto(
          this.scratchOpenLight,
          TUNNEL_CABIN,
          c.tunnelDepth,
          this.scratchFinalLight
        );
        const isNear = slot === seatSlot && zoom > 0.15;
        this.cabin.draw(
          c.mvp,
          c.pt,
          c.cos,
          c.sin,
          this.scratchFinalLight,
          this.boardShadow,
          isNear
        );
      }
      this.cabin.end();
    }

    // 4. Landscape opaque & cutout layers (things -> ground -> trees) with Early-Z!
    const drawLand = Boolean(land && show > 0);
    if (drawLand && land) {
      const landFrame = {
        view: this.view,
        frustum: this.frustum,
        shadow: this.boardShadow.map,
        lightVP: this.boardShadow.vp,
        show,
      };
      this.lands.drawOpaque(id, land, landFrame);
      // 5. Distant panorama sky LAST: Early-Z skips 75-85% of sky pixels!
      this.lands.drawSky(id, landFrame);
    }

    // 6. Blended pass: contact AO shadows, fading tunnel cutaway, reflective glass.
    this.bindSceneProgram(eye, outdoors, show, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    for (let slot = 0; slot < 5; slot++) {
      const c = this.cars[slot];
      if (!c.visible) continue;
      if (slot === seatSlot && zoom > 0.85) continue;
      gl.uniform2f(this.sLoc.uModelPos, c.pt.x, c.pt.y);
      gl.uniform2f(this.sLoc.uRotZ, c.cos, c.sin);
      this.drawBatch(
        this.batches.carShadow,
        c.mvp,
        1,
        1,
        1,
        0.72,
        this.shadowTex
      );
    }

    if (tunnelAlpha > 0.004 && tunnelAlpha < 1 && tunnelVisible) {
      gl.uniform2f(this.sLoc.uModelPos, 0, 0);
      gl.uniform2f(this.sLoc.uRotZ, 1, 0);
      this.drawBatch(this.batches.tunnel, vp, 1, 1, 1, tunnelAlpha);
    }

    for (let slot = 0; slot < 5; slot++) {
      const c = this.cars[slot];
      if (!c.visible) continue;
      gl.uniform2f(this.sLoc.uModelPos, c.pt.x, c.pt.y);
      gl.uniform2f(this.sLoc.uRotZ, c.cos, c.sin);
      if (slot === 0) {
        this.drawBatch(this.batches.engineGlass, c.mvp, 0.07, 0.11, 0.15, 0.46);
      } else {
        const clear = slot === seatSlot ? 1 - 0.85 * smooth(0.4, 0.8, zoom) : 1;
        this.drawBatch(
          this.batches.coachGlassAll,
          c.mvp,
          0.07,
          0.1,
          0.14,
          0.14 * clear
        );
      }
    }

    if (this.isWebGL2) {
      (gl as WebGL2RenderingContext).bindVertexArray(null);
    }
    gl.depthMask(true);
  }

  destroy() {
    this.destroyed = true;
    this.stopLoop();
    this.resizeObserver.disconnect();
    this.motionQuery.removeEventListener("change", this.onMotionChange);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    window.removeEventListener("scroll", this.onScroll);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);

    this.cabin.destroy();
    this.lands.destroy();
    const gl = this.gl;
    if (this.shadowTex) gl.deleteTexture(this.shadowTex);
    for (const target of [this.boardShadow, this.seatShadow]) {
      gl.deleteTexture(target.map);
      if (target.depth) gl.deleteRenderbuffer(target.depth);
      gl.deleteFramebuffer(target.frame);
    }
    for (const batch of Object.values(this.batches)) {
      if (this.isWebGL2 && batch.vao) {
        (gl as WebGL2RenderingContext).deleteVertexArray(batch.vao);
      }
      gl.deleteBuffer(batch.buffer);
    }
    for (const sm of Object.values(this.shadowBatches)) {
      if (this.isWebGL2 && sm.vao) {
        (gl as WebGL2RenderingContext).deleteVertexArray(sm.vao);
      }
      gl.deleteBuffer(sm.buffer);
    }
    gl.deleteProgram(this.shadowProg);
    gl.deleteProgram(this.sceneProg);
  }
}
