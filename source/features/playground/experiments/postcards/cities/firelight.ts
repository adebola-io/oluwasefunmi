import { Vector3, Vector4 } from "three";
import { isNewYearNear } from "../fireworks/newYear";

/** How many bursts can light a city at the same time. */
export const FIRES = 3;

/**
 * The light that fireworks throw on a city. Every city's shaders share these,
 * and the fireworks fill them in: where a burst is (east, north, up) with one
 * over its reach squared, and its colour. A reach of 0 is no fire at all.
 */
export const firelight = {
  uFire: { value: Array.from({ length: FIRES }, () => new Vector4()) },
  uFireInk: { value: Array.from({ length: FIRES }, () => new Vector3()) },
};

const isNear = isNewYearNear();

/** Goes before a city's `haze`, which has `uN` for how far night has fallen. */
export const FIRELIGHT = isNear
  ? /* glsl */ `
uniform vec4 uFire[${FIRES}]; uniform vec3 uFireInk[${FIRES}];
vec3 firelight(vec3 c,vec3 p){ if(uFire[0].w<=0.||uN<=0.) return c; vec3 l=vec3(0.); for(int i=0;i<${FIRES};i++){ if(uFire[i].w<=0.) break; vec3 d=uFire[i].xyz-p; l+=uFireInk[i]/(1.+dot(d,d)*uFire[i].w); } return c+(min(c,vec3(.10))+.0012)*l*uN*uN; }
`
  : "";

/** Goes first inside it, with `c` the colour of the surface and `p` its place. */
export const LIT = isNear ? "c=firelight(c,p); " : "";
