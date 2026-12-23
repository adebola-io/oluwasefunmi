// Pictures to the GPU: decoded and optionally downscaled off the main thread,
// with compact GPU storage formats (RGB565 / RG8) and zero-spike streaming.

import { openPicture, type UnpackedPicture } from "./unpackedPicture";

type Gl = WebGLRenderingContext | WebGL2RenderingContext;

export type TextureFormat = "rgba" | "rgb565" | "rg8";

export interface UploadTextureOptions {
  /** Both ways, or only from side to side. */
  repeats: boolean | "x";
  mipmaps: boolean;
  maxAniso?: number;
  /** Clamp dimensions during decode so phones never allocate oversized VRAM. */
  maxWidth?: number;
  maxHeight?: number;
  /** Compact GPU internal format where alpha or extra channels are unused. */
  format?: TextureFormat;
  /** Decode & upload one texture at a time to cap peak CPU bitmap memory. */
  serialized?: boolean;
  /** Set for pictures with see-through parts, whose hidden colours matter. */
  hasAlpha?: boolean;
}

type DecodedSource = ImageBitmap | HTMLImageElement;

interface TextureStorage {
  inside: number;
  format: number;
  type: number;
}

interface GlCaps {
  maxTexSize: number;
  anisoExt: EXT_texture_filter_anisotropic | null;
}

const capsCache = new WeakMap<Gl, GlCaps>();

function getCaps(gl: Gl): GlCaps {
  let caps = capsCache.get(gl);
  if (!caps) {
    const anisoExt =
      gl.getExtension("EXT_texture_filter_anisotropic") ??
      gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    caps = {
      maxTexSize: (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) || 4096,
      anisoExt,
    };
    capsCache.set(gl, caps);
  }
  return caps;
}

function isPowerOfTwo(v: number) {
  return (v & (v - 1)) === 0;
}

function nextPowerOfTwo(v: number) {
  let p = 1;
  while (p < v && p < 2048) p <<= 1;
  return p;
}

/**
 * Decodes an image URL off the main thread when `createImageBitmap` is available,
 * resizing down off-thread if it exceeds `maxW x maxH`.
 */
async function decodeImage(
  url: string,
  maxW: number,
  maxH: number
): Promise<DecodedSource | null> {
  try {
    if (typeof createImageBitmap === "function") {
      const response = await fetch(url);
      if (!response.ok) return null;
      const blob = await response.blob();
      // Keep the colour stored under see-through pixels. Without this, every
      // cut-out gets a dark rim when it is drawn small.
      const bmp = await createImageBitmap(blob, { premultiplyAlpha: "none" });
      if (bmp.width > maxW || bmp.height > maxH) {
        const scale = Math.min(maxW / bmp.width, maxH / bmp.height);
        const resizeWidth = Math.max(1, Math.round(bmp.width * scale));
        const resizeHeight = Math.max(1, Math.round(bmp.height * scale));
        try {
          const smaller = await createImageBitmap(bmp, {
            premultiplyAlpha: "none",
            resizeWidth,
            resizeHeight,
            resizeQuality: "medium",
          });
          bmp.close();
          return smaller;
        } catch {
          return bmp;
        }
      }
      return bmp;
    }
  } catch {
    // Fall back to HTMLImageElement below.
  }

  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

function closeDecoded(source: DecodedSource | null) {
  if (source && "close" in source && typeof source.close === "function") {
    source.close();
  }
}

/** How a texture is kept on the graphics chip. */
function storageOf(
  gl: Gl,
  isWebGL2: boolean,
  format?: TextureFormat
): TextureStorage {
  if (isWebGL2 && format === "rg8") {
    const { RG8, RG } = gl as WebGL2RenderingContext;
    return { inside: RG8, format: RG, type: gl.UNSIGNED_BYTE };
  }
  if (format === "rgb565") {
    const inside = isWebGL2 ? (gl as WebGL2RenderingContext).RGB565 : gl.RGB;
    return { inside, format: gl.RGB, type: gl.UNSIGNED_SHORT_5_6_5 };
  }
  return { inside: gl.RGBA, format: gl.RGBA, type: gl.UNSIGNED_BYTE };
}

/** Uploads a canvas or decoded image into a WebGL texture. */
export function uploadTexture(
  gl: Gl,
  isWebGL2: boolean,
  source: TexImageSource,
  options: UploadTextureOptions
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;

  const caps = getCaps(gl);
  let uploadSource: TexImageSource = source;
  const w =
    "naturalWidth" in source
      ? source.naturalWidth
      : "width" in source
        ? source.width
        : 0;
  const h =
    "naturalHeight" in source
      ? source.naturalHeight
      : "height" in source
        ? source.height
        : 0;

  const limitW = Math.min(caps.maxTexSize, options.maxWidth ?? caps.maxTexSize);
  const limitH = Math.min(
    caps.maxTexSize,
    options.maxHeight ?? caps.maxTexSize
  );

  // WebGL 1 requires power-of-two dimensions for REPEAT and mipmaps.
  const needsPot = !isWebGL2 && (options.repeats || options.mipmaps);
  if (needsPot && (!isPowerOfTwo(w) || !isPowerOfTwo(h))) {
    const potW = Math.min(limitW, nextPowerOfTwo(w));
    const potH = Math.min(limitH, nextPowerOfTwo(h));
    const tmp = document.createElement("canvas");
    tmp.width = potW;
    tmp.height = potH;
    const ctx = tmp.getContext("2d");
    if (ctx) {
      ctx.drawImage(source as CanvasImageSource, 0, 0, potW, potH);
      uploadSource = tmp;
    }
  } else if (w > limitW || h > limitH) {
    const scale = Math.min(limitW / w, limitH / h);
    const tmp = document.createElement("canvas");
    tmp.width = Math.max(1, Math.round(w * scale));
    tmp.height = Math.max(1, Math.round(h * scale));
    const ctx = tmp.getContext("2d");
    if (ctx) {
      ctx.drawImage(source as CanvasImageSource, 0, 0, tmp.width, tmp.height);
      uploadSource = tmp;
    }
  }

  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);

  const { inside, format, type } = storageOf(gl, isWebGL2, options.format);
  gl.texImage2D(gl.TEXTURE_2D, 0, inside, format, type, uploadSource);
  const canShrink =
    isWebGL2 || (isPowerOfTwo(w) && isPowerOfTwo(h)) || uploadSource !== source;
  setSampling(gl, options, options.mipmaps && canShrink);
  return tex;
}

/** Sets how the bound texture is read, and makes its smaller copies. */
function setSampling(
  gl: Gl,
  options: UploadTextureOptions,
  hasMipmaps: boolean
) {
  const caps = getCaps(gl);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_S,
    options.repeats ? gl.REPEAT : gl.CLAMP_TO_EDGE
  );
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_WRAP_T,
    options.repeats === true ? gl.REPEAT : gl.CLAMP_TO_EDGE
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  if (hasMipmaps) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR
    );
    if (options.maxAniso && options.maxAniso > 1 && caps.anisoExt) {
      gl.texParameterf(
        gl.TEXTURE_2D,
        caps.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT,
        options.maxAniso
      );
    }
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  gl.bindTexture(gl.TEXTURE_2D, null);
}

/** Settles at the next frame, or soon after if the page is hidden. */
function nextFrame() {
  return new Promise<void>((resolve) => {
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    requestAnimationFrame(done);
    setTimeout(done, 250);
  });
}

// Handing a large picture to the graphics chip takes a moment, so they go one
// at a time with a frame drawn in between, and the train never stutters.
let uploads = Promise.resolve();
function takeTurn() {
  uploads = uploads.then(nextFrame).then(nextFrame);
  return uploads;
}

/** The most pixels handed over in one frame. More than this drops frames. */
const STRIP_PIXELS = 2_200_000;

/** Hands a large picture over a strip at a time, with frames in between. */
async function uploadInStrips(
  gl: WebGL2RenderingContext,
  source: ImageBitmap,
  options: UploadTextureOptions
): Promise<WebGLTexture | null> {
  const { width, height } = source;
  const { inside, format, type } = storageOf(gl, true, options.format);
  const rows = Math.max(1, Math.floor(STRIP_PIXELS / width));
  await takeTurn();
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(
    gl.TEXTURE_2D,
    options.mipmaps ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1,
    inside === gl.RGBA ? gl.RGBA8 : inside,
    width,
    height
  );
  for (let y = 0; y < height; y += rows) {
    const strip = await createImageBitmap(
      source,
      0,
      y,
      width,
      Math.min(rows, height - y),
      { premultiplyAlpha: "none" }
    );
    await takeTurn();
    if (!gl.isContextLost()) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, format, type, strip);
    }
    strip.close();
  }
  if (gl.isContextLost()) return null;
  await takeTurn();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  setSampling(gl, options, options.mipmaps);
  return tex;
}

/** The most pixels sent as plain bytes in one frame: 4 MB of them. */
const ROWS_PIXELS = 1_000_000;

/** Keeps only the red and green of each pixel. */
function toRedGreen(rgba: Uint8Array) {
  const count = rgba.length / 4;
  const out = new Uint8Array(count * 2);
  for (let i = 0; i < count; i++) {
    out[i * 2] = rgba[i * 4];
    out[i * 2 + 1] = rgba[i * 4 + 1];
  }
  return out;
}

/** Hands over a picture the worker has unpacked, a few rows per frame. */
async function uploadRows(
  gl: WebGL2RenderingContext,
  picture: UnpackedPicture,
  options: UploadTextureOptions
): Promise<WebGLTexture | null> {
  const { width, height } = picture;
  const isRedGreen = options.format === "rg8";
  const rows = Math.max(1, Math.floor(ROWS_PIXELS / width));
  await takeTurn();
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(
    gl.TEXTURE_2D,
    options.mipmaps ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1,
    isRedGreen ? gl.RG8 : gl.RGBA8,
    width,
    height
  );
  try {
    for (let y = 0; y < height; y += rows) {
      const count = Math.min(rows, height - y);
      const rgba = await picture.read(y, count);
      const pixels = isRedGreen ? toRedGreen(rgba) : rgba;
      await takeTurn();
      if (gl.isContextLost()) return null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        y,
        width,
        count,
        isRedGreen ? gl.RG : gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels
      );
    }
  } catch {
    gl.deleteTexture(tex);
    return null;
  }
  await takeTurn();
  if (gl.isContextLost()) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  setSampling(gl, options, options.mipmaps);
  return tex;
}

let uploading = 0;

/** Loads through the worker. Gives null where the browser cannot. */
async function loadUnpacked(
  gl: WebGL2RenderingContext,
  url: string,
  maxW: number,
  maxH: number,
  options: UploadTextureOptions
) {
  const picture = await openPicture(url, maxW, maxH, options.hasAlpha ?? false);
  if (!picture) return null;
  uploading++;
  try {
    return await uploadRows(gl, picture, options);
  } finally {
    uploading--;
    picture.close();
  }
}

/** Whether a picture is on its way to the graphics chip right now. */
export function isUploading() {
  return uploading > 0;
}

// On 4GB Android phones, decode+upload one texture at a time so CPU memory
// never holds 5 full uncompressed bitmaps simultaneously.
let decodeQueue = Promise.resolve();

/** Loads a picture straight into a texture. Gives null if it cannot. */
export async function loadTexture(
  gl: Gl,
  isWebGL2: boolean,
  url: string,
  options: UploadTextureOptions
): Promise<WebGLTexture | null> {
  const caps = getCaps(gl);
  const maxW = Math.min(caps.maxTexSize, options.maxWidth ?? caps.maxTexSize);
  const maxH = Math.min(caps.maxTexSize, options.maxHeight ?? caps.maxTexSize);

  // The leanest phones keep the older path: it needs less memory at once.
  if (isWebGL2 && !options.serialized && options.format !== "rgb565") {
    const gl2 = gl as WebGL2RenderingContext;
    const unpacked = await loadUnpacked(gl2, url, maxW, maxH, options);
    if (unpacked || gl.isContextLost()) return unpacked;
  }

  const run = async (): Promise<WebGLTexture | null> => {
    const source = await decodeImage(url, maxW, maxH);
    if (!source) return null;
    const isLarge = source.width * source.height > STRIP_PIXELS * 1.5;
    const fits = source.width <= maxW && source.height <= maxH;
    if (isWebGL2 && isLarge && fits && "close" in source) {
      const gl2 = gl as WebGL2RenderingContext;
      const whole = await uploadInStrips(gl2, source, options);
      closeDecoded(source);
      return whole;
    }
    await takeTurn();
    const tex = gl.isContextLost()
      ? null
      : uploadTexture(gl, isWebGL2, source, options);
    closeDecoded(source);
    return tex;
  };

  if (options.serialized) {
    const job = decodeQueue.then(run);
    decodeQueue = job.then(
      () => undefined,
      () => undefined
    );
    return job;
  }
  return run();
}
