// Unpacks pictures away from the page. Safari does this work on whichever
// thread asks for it, so asking from the page froze the ride for a third of a
// second at a time. What goes back is plain bytes, which every browser hands
// to the graphics chip quickly.

import type {
  OpenPicture,
  PictureReply,
  PictureRequest,
  ReadRows,
} from "./pictureMessages";

interface Reader {
  read(y: number, rows: number): ArrayBuffer;
}

interface OpenJob {
  read: Reader["read"];
  close: () => void;
}

interface WorkerScope {
  postMessage(message: PictureReply, transfer?: Transferable[]): void;
  addEventListener(
    type: "message",
    listener: (event: MessageEvent<PictureRequest>) => void
  ): void;
}

const scope = self as unknown as WorkerScope;

const open = new Map<number, OpenJob>();
// One picture is unpacked at a time: the largest is 67 MB.
let queue: Promise<unknown> = Promise.resolve();

/** Reads a picture through a 2D canvas, exact wherever it is solid. */
function solidReader(bitmap: ImageBitmap): Reader {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas");
  const { width } = bitmap;
  return {
    read(y, rows) {
      if (canvas.width !== width || canvas.height !== rows) {
        canvas.width = width;
        canvas.height = rows;
      }
      // Or the last rows would show through the see-through parts of these.
      context.clearRect(0, 0, width, rows);
      context.drawImage(bitmap, 0, y, width, rows, 0, 0, width, rows);
      return context.getImageData(0, 0, width, rows).data.buffer as ArrayBuffer;
    },
  };
}

let glCanvas: OffscreenCanvas | null = null;
let sharedGl: WebGL2RenderingContext | null = null;

/**
 * Reads a picture that is partly see-through. A 2D canvas forgets the colour
 * under see-through pixels, which would give every tree a dark rim.
 */
function cutOutReader(bitmap: ImageBitmap): Reader {
  glCanvas ??= new OffscreenCanvas(1, 1);
  sharedGl ??= glCanvas.getContext("webgl2");
  const gl = sharedGl;
  if (!gl || gl.isContextLost()) throw new Error("No WebGL in the worker");
  const { width, height } = bitmap;
  const pixels = new Uint8Array(width * height * 4);
  const texture = gl.createTexture();
  const frame = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0
  );
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const hasFailed = gl.getError() !== gl.NO_ERROR;
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(texture);
  if (hasFailed) throw new Error("Could not read the picture back");
  return {
    read(y, rows) {
      const stride = width * 4;
      return pixels.slice(y * stride, (y + rows) * stride).buffer;
    },
  };
}

async function decode(blob: Blob, maxW: number, maxH: number) {
  const whole = await createImageBitmap(blob, { premultiplyAlpha: "none" });
  if (whole.width <= maxW && whole.height <= maxH) return whole;
  const scale = Math.min(maxW / whole.width, maxH / whole.height);
  const smaller = await createImageBitmap(whole, {
    premultiplyAlpha: "none",
    resizeWidth: Math.max(1, Math.round(whole.width * scale)),
    resizeHeight: Math.max(1, Math.round(whole.height * scale)),
    resizeQuality: "medium",
  });
  whole.close();
  return smaller;
}

function makeReader(bitmap: ImageBitmap, hasAlpha: boolean) {
  if (!hasAlpha) return solidReader(bitmap);
  try {
    return cutOutReader(bitmap);
  } catch {
    // Safari drops the hidden colour while decoding, so nothing more is lost.
    return solidReader(bitmap);
  }
}

/** Opens a picture, and settles once the page has finished with it. */
async function hold(request: OpenPicture, download: Promise<Blob>) {
  const { id, maxW, maxH, hasAlpha } = request;
  try {
    const bitmap = await decode(await download, maxW, maxH);
    const { width, height } = bitmap;
    const reader = makeReader(bitmap, hasAlpha);
    await new Promise<void>((resolve) => {
      open.set(id, { read: reader.read, close: resolve });
      scope.postMessage({ kind: "opened", id, width, height });
    });
    bitmap.close();
  } catch {
    scope.postMessage({ kind: "failed", id });
  } finally {
    open.delete(id);
  }
}

async function fetchBlob(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}

function sendRows({ id, y, rows }: ReadRows) {
  const job = open.get(id);
  if (!job) return;
  try {
    const pixels = job.read(y, rows);
    scope.postMessage({ kind: "rows", id, pixels }, [pixels]);
  } catch {
    scope.postMessage({ kind: "failed", id });
    job.close();
  }
}

scope.addEventListener("message", ({ data }) => {
  if (data.kind === "rows") return sendRows(data);
  if (data.kind === "close") return open.get(data.id)?.close();
  // Downloads overlap; only the unpacking waits its turn.
  const download = fetchBlob(data.url);
  download.catch(() => {});
  queue = queue.then(() => hold(data, download));
});
