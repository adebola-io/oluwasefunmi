import * as THREE from "three";

const VERTEX = /* glsl */ `
in vec3 position;
out vec2 vUv;
uniform vec2 uSpan;
uniform vec3 uView;
void main() {
  vUv = .5 + (position.xy - uView.yz) / uView.x * .5 * uSpan;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

// The colour washes off first, spreading out from the landmark in brush
// strokes. The ink goes last, so for a moment the pen lines
// stand on the real thing.
const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 color;
uniform sampler2D uDrawing;
uniform vec2 uHeart;
uniform float uCover;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 cell = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(cell), hash(cell + vec2(1, 0)), f.x),
    mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec3 paint = texture(uDrawing, vUv).rgb;
  // Soft patches, pulled into slanting strokes like a wet brush going over them.
  vec2 stroke = mat2(.94, -.34, .34, .94) * vUv + noise(vUv * 9.) * .03;
  float patches = noise(vUv * 5.) * .46 + noise(vUv * 13.) * .22 + noise(stroke * vec2(9., 74.)) * .2 + noise(stroke * vec2(26., 190.)) * .12;
  float ink = 1. - smoothstep(.12, .42, max(paint.r, max(paint.g, paint.b)));
  // When each spot lets go, 0 first and 1 last.
  float order = clamp(distance(vUv, uHeart) * .62 + patches * .42 - .08, 0., .74) + ink * .26;
  float gone = 1. - uCover;
  float left = 1. - smoothstep(order - .16, order + .02, gone * 1.18 - .16);
  color = vec4(paint, left);
}`;

/** The drawing, laid over the 3D picture inside the same canvas. */
export function createVeil(drawing: ImageBitmap) {
  const texture = new THREE.Texture(drawing);
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  // A hair of paper past its own edge, for when the frame runs ahead of it.
  texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  // Once it is on the graphics chip, the page has no more use for its own copy.
  texture.onUpdate = () => {
    texture.onUpdate = null;
    drawing.close();
  };

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
      3
    )
  );
  const uniforms = {
    uDrawing: { value: texture },
    uSpan: { value: new THREE.Vector2(1, 1) },
    uView: { value: new THREE.Vector3(1, 0, 0) },
    uHeart: { value: new THREE.Vector2(0.5, 0.5) },
    uCover: { value: 1 },
  };
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;

  return {
    mesh,
    texture,
    /** 1 is all drawing, 0 is all city. */
    cover(amount: number) {
      uniforms.uCover.value = amount;
      mesh.visible = amount > 0;
    },
    /**
     * How much of the square drawing the page shows, across and down, and the
     * size and place that view has in the canvas.
     */
    look(across: number, down: number, scale: number, x: number, y: number) {
      uniforms.uSpan.value.set(across, down);
      uniforms.uView.value.set(scale, x, y);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
