/**
 * Reads the shadow map. `uShadowMap` must be bound by the caller.
 * On WebGL2 (`SHADOW_HW`), uses a hardware depth texture with `sampler2DShadow`
 * and linear 2x2 PCF in hardware (1-4 fetches instead of 9-16 manual RGBA unpacks).
 * On WebGL1, falls back to RGBA8-packed depth.
 */
export const SHADOW_GLSL = `
#ifdef SHADOW_HW
uniform highp sampler2DShadow uShadowMap;

float sampleShadow(vec4 sp) {
  vec3 sc = sp.xyz / sp.w * 0.5 + 0.5;
  if (sc.x <= 0.002 || sc.x >= 0.998 || sc.y <= 0.002 || sc.y >= 0.998 || sc.z >= 0.999) {
    return 1.0;
  }
  float cur = sc.z - 0.0026;
#ifdef QUALITY_LOW
  // Single hardware 2x2 bilinear PCF tap (4 effective samples in 1 fetch).
  return texture(uShadowMap, vec3(sc.xy, cur));
#elif defined(QUALITY_MEDIUM)
  float r = 1.6 / SHADOW_SIZE_F;
  float lit = texture(uShadowMap, vec3(sc.xy + vec2(-r, -r * 0.5), cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(r, r * 0.5), cur));
  return lit * 0.5;
#else
  // 4-tap rotated Poisson with hardware 2x2 PCF = 16 effective samples in 4 fetches.
  float r = 2.6 / SHADOW_SIZE_F;
  float lit = texture(uShadowMap, vec3(sc.xy + vec2(-0.88, -0.35) * r, cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(0.88, 0.35) * r, cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(-0.35, 0.88) * r, cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(0.35, -0.88) * r, cur));
  return lit * 0.25;
#endif
}
#else
uniform sampler2D uShadowMap;
float unpackDepth(vec4 rgba) {
  const vec4 bitShift = vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0);
  return dot(rgba, bitShift);
}

// 1 is lit, 0 is in shadow: WebGL1 fallback using packed RGBA8 depth.
float sampleShadow(vec4 sp) {
  vec3 sc = sp.xyz / sp.w * 0.5 + 0.5;
  if (sc.x <= 0.002 || sc.x >= 0.998 || sc.y <= 0.002 || sc.y >= 0.998 || sc.z >= 0.999) {
    return 1.0;
  }
  float cur = sc.z - 0.0024;
#ifdef QUALITY_LOW
  float r = 1.5 / SHADOW_SIZE_F;
  float lit = step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-r, -r))));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(r, -r))));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-r, r))));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(r, r))));
  return lit * 0.25;
#elif defined(FEW_SAMPLES)
  vec2 at = sc.xy * SHADOW_SIZE_F;
  vec2 cell = floor(at);
  vec2 part = at - cell;
  float lit = 0.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 w = clamp(1.5 - abs(o + 0.5 - part), 0.0, 1.0);
      float seen = unpackDepth(texture2D(uShadowMap, (cell + o + 0.5) / SHADOW_SIZE_F));
      lit += w.x * w.y * step(cur, seen);
    }
  }
  return smoothstep(0.0, 1.0, lit / 4.0);
#else
  float r = 4.2 / SHADOW_SIZE_F;
  float lit = 0.0;
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-0.94, -0.34) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.94,  0.34) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-0.34,  0.94) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.34, -0.94) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-0.62, -0.68) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.62,  0.68) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-0.68,  0.52) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.68, -0.52) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2(-0.28, -0.35) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.35,  0.22) * r)));
  lit += step(cur, unpackDepth(texture2D(uShadowMap, sc.xy + vec2( 0.05,  0.55) * r)));
  return lit / 12.0;
#endif
}
#endif
`;

/**
 * Follows SHADOW_GLSL. Smooth close-up cabin shadows where edges sit right next
 * to the viewer.
 */
export const CLOSE_SHADOW_GLSL = `
float sampleCloseShadow(vec4 sp) {
#ifdef SHADOW_HW
  vec3 sc = sp.xyz / sp.w * 0.5 + 0.5;
  if (sc.x <= 0.004 || sc.x >= 0.996 || sc.y <= 0.004 || sc.y >= 0.996 || sc.z >= 0.999) {
    return 1.0;
  }
  float cur = sc.z - 0.0026;
#ifdef QUALITY_LOW
  return texture(uShadowMap, vec3(sc.xy, cur));
#elif defined(QUALITY_MEDIUM)
  float d = 0.75 / SHADOW_SIZE_F;
  float lit = texture(uShadowMap, vec3(sc.xy + vec2(-d, -d), cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(d, d), cur));
  return smoothstep(0.0, 1.0, lit * 0.5);
#else
  float d = 0.85 / SHADOW_SIZE_F;
  float lit = texture(uShadowMap, vec3(sc.xy + vec2(-d, -d), cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(d, -d), cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(-d, d), cur));
  lit += texture(uShadowMap, vec3(sc.xy + vec2(d, d), cur));
  return smoothstep(0.0, 1.0, lit * 0.25);
#endif
#else
#ifdef FEW_SAMPLES
  return sampleShadow(sp);
#else
  vec3 sc = sp.xyz / sp.w * 0.5 + 0.5;
  if (sc.x <= 0.004 || sc.x >= 0.996 || sc.y <= 0.004 || sc.y >= 0.996 || sc.z >= 0.999) {
    return 1.0;
  }
  vec2 at = sc.xy * SHADOW_SIZE_F - 0.5;
  vec2 cell = floor(at);
  vec2 part = at - cell;
  float lit = 0.0;
  for (int y = -1; y <= 2; y++) {
    for (int x = -1; x <= 2; x++) {
      vec2 o = vec2(float(x), float(y));
      vec2 w = clamp(2.0 - abs(o - part), 0.0, 1.0);
      float seen = unpackDepth(texture2D(uShadowMap, (cell + o + 0.5) / SHADOW_SIZE_F));
      lit += w.x * w.y * step(sc.z - 0.0024, seen);
    }
  }
  return smoothstep(0.0, 1.0, lit / 9.0);
#endif
#endif
}
`;

/** Smooth value noise. */
export const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
`;
