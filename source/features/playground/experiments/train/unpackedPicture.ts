// The page's side of pictureWorker: opens a picture and reads it a few rows at
// a time, without ever unpacking anything on the page's own thread.

import type { PictureReply, PictureRequest } from "./pictureMessages";

export interface UnpackedPicture {
  width: number;
  height: number;
  /** Red, green, blue and alpha bytes for some rows, top row first. */
  read: (y: number, rows: number) => Promise<Uint8Array>;
  close: () => void;
}

interface Waiting {
  resolve: (reply: PictureReply) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let isBroken = false;
let lastId = 0;
const waiting = new Map<number, Waiting>();

function handleReply({ data }: MessageEvent<PictureReply>) {
  const entry = waiting.get(data.id);
  if (!entry) return;
  waiting.delete(data.id);
  if (data.kind === "failed") entry.reject(new Error("Picture failed"));
  else entry.resolve(data);
}

function handleBreakdown() {
  isBroken = true;
  worker?.terminate();
  worker = null;
  for (const { reject } of waiting.values()) reject(new Error("Worker broke"));
  waiting.clear();
}

function getWorker() {
  if (isBroken || typeof OffscreenCanvas === "undefined") return null;
  if (!worker) {
    try {
      worker = new Worker(new URL("./pictureWorker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      isBroken = true;
      return null;
    }
    worker.addEventListener("message", handleReply);
    worker.addEventListener("error", handleBreakdown);
  }
  return worker;
}

function ask(target: Worker, request: PictureRequest) {
  return new Promise<PictureReply>((resolve, reject) => {
    waiting.set(request.id, { resolve, reject });
    target.postMessage(request);
  });
}

/** Opens a picture off the page's thread. Gives null where that cannot work. */
export async function openPicture(
  url: string,
  maxW: number,
  maxH: number,
  hasAlpha: boolean
): Promise<UnpackedPicture | null> {
  const target = getWorker();
  if (!target) return null;
  lastId++;
  const id = lastId;
  try {
    const opened = await ask(target, {
      kind: "open",
      id,
      // A worker resolves plain paths against its own address, not the page's.
      url: new URL(url, location.href).href,
      maxW,
      maxH,
      hasAlpha,
    });
    if (opened.kind !== "opened") return null;
    return {
      width: opened.width,
      height: opened.height,
      async read(y, rows) {
        const reply = await ask(target, { kind: "rows", id, y, rows });
        if (reply.kind !== "rows") throw new Error("Expected rows");
        return new Uint8Array(reply.pixels);
      },
      close: () => target.postMessage({ kind: "close", id }),
    };
  } catch {
    return null;
  }
}
