import type { DeviceProfile } from "./quality";

type Gl = WebGLRenderingContext | WebGL2RenderingContext;

export interface ProgramOptions {
  isWebGL2: boolean;
  profile: DeviceProfile;
  /** True when the shadow targets use hardware depth textures (`sampler2DShadow`). */
  hwShadow?: boolean;
  /** Extra preprocessor `#define` lines (without trailing newline). */
  defines?: string[];
}

function compileShader(gl: Gl, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) ?? "shader compile error";
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function buildDefines(options: ProgramOptions): string {
  const lines: string[] = [];
  if (options.isWebGL2) lines.push("#define WEBGL2");
  if (options.hwShadow) lines.push("#define SHADOW_HW");
  lines.push(`#define SHADOW_SIZE_F ${options.profile.shadowSize}.0`);
  if (options.profile.tier === "low") {
    lines.push("#define FEW_SAMPLES");
    lines.push("#define QUALITY_LOW");
  } else if (options.profile.tier === "medium") {
    lines.push("#define FEW_SAMPLES");
    lines.push("#define QUALITY_MEDIUM");
  } else {
    lines.push("#define QUALITY_HIGH");
  }
  if (!options.profile.antialias) lines.push("#define NO_MSAA");
  if (options.defines) {
    for (const d of options.defines) lines.push(d);
  }
  return `${lines.join("\n")}\n`;
}

function wrapVertexSource(vsSrc: string, options: ProgramOptions): string {
  const defs = buildDefines(options);
  if (!options.isWebGL2) return defs + vsSrc;
  return (
    "#version 300 es\n" +
    "#define attribute in\n" +
    "#define varying out\n" +
    defs +
    vsSrc
  );
}

function wrapFragmentSource(fsSrc: string, options: ProgramOptions): string {
  const defs = buildDefines(options);
  if (!options.isWebGL2) return defs + fsSrc;
  return (
    "#version 300 es\n" +
    "#define varying in\n" +
    "#define texture2D texture\n" +
    "out highp vec4 squireFragColor;\n" +
    "#define gl_FragColor squireFragColor\n" +
    defs +
    fsSrc
  );
}

/** Fills in depth only. Goes with the vertex shader of what it stands in for. */
export const DEPTH_FS = `
precision mediump float;
void main() { gl_FragColor = vec4(0.0); }
`;

export function createProgram(
  gl: Gl,
  vsSrc: string,
  fsSrc: string,
  options: ProgramOptions,
  /** Inputs to give fixed places, so two programs can share a vertex array. */
  attributes: readonly string[] = []
): WebGLProgram {
  const vs = compileShader(
    gl,
    gl.VERTEX_SHADER,
    wrapVertexSource(vsSrc, options)
  );
  const fs = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    wrapFragmentSource(fsSrc, options)
  );
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  attributes.forEach((name, place) => gl.bindAttribLocation(prog, place, name));
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) ?? "program link error";
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}
