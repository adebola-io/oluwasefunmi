import * as THREE from "three";

const LONG_SIDE = 2048;
// Clear pixels round the shape, so its edges blend out instead of being cut.
const MARGIN = 4;

const VERTEX = /* glsl */ `
in vec3 position;
out vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vAt;
out vec4 color;
uniform sampler2D uShape;
uniform vec4 uBox;
uniform vec2 uMargin;
uniform float uPresence;
void main() {
  vec2 on = (vAt - uBox.xy) / uBox.zw * .5 + .5;
  vec2 at = uMargin + on * (1. - 2. * uMargin);
  bool outside = any(lessThan(at, vec2(0.))) || any(greaterThan(at, vec2(1.)));
  color = vec4(0., 0., 0., outside ? 0. : texture(uShape, at).r * uPresence);
}`;

/** Draws the picture's outline, a CSS `path()` in pixels, as white on black. */
function paintShape(edge: string, width: number, height: number) {
  const scale = LONG_SIDE / Math.max(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale) + 2 * MARGIN;
  canvas.height = Math.round(height * scale) + 2 * MARGIN;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D canvas");
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(MARGIN, MARGIN);
  context.scale(scale, scale);
  context.fillStyle = "#fff";
  const outline = /"([^"]+)"/.exec(edge)?.[1];
  if (outline) context.fill(new Path2D(outline));
  else context.fillRect(0, 0, width, height);
  return canvas;
}

/**
 * Cuts everything drawn so far to the uneven edge of the card's picture, inside
 * the same canvas. Picture and edge are one drawing, so they can never drift
 * apart.
 */
export function createFrameMask(edge: string, width: number, height: number) {
  const canvas = paintShape(edge, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.colorSpace = THREE.NoColorSpace;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
      3
    )
  );
  const uniforms = {
    uShape: { value: texture },
    uBox: { value: new THREE.Vector4(0, 0, 1, 1) },
    uMargin: {
      value: new THREE.Vector2(MARGIN / canvas.width, MARGIN / canvas.height),
    },
    uPresence: { value: 0 },
  };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    // What is there, times this; and this becomes how solid the canvas is.
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.ZeroFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1001;

  return {
    mesh,
    /** Centre and half size, where the canvas runs from -1 to 1. */
    box(x: number, y: number, halfWidth: number, halfHeight: number) {
      uniforms.uBox.value.set(x, y, halfWidth, halfHeight);
    },
    /** 0 is not there at all, 1 is solid. */
    presence(amount: number) {
      uniforms.uPresence.value = amount;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
