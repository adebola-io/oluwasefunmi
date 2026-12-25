const pause = () => new Promise((resolve) => setTimeout(resolve, 4));

/**
 * Waits until the graphics chip has done everything asked of it so far, while
 * the page carries on. False if the chip was lost.
 */
export async function chipIsDone(gl: WebGL2RenderingContext) {
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!fence) return false;
  gl.flush();
  let state: number = gl.TIMEOUT_EXPIRED;
  while (state === gl.TIMEOUT_EXPIRED && !gl.isContextLost()) {
    await pause();
    state = gl.clientWaitSync(fence, 0, 0);
  }
  gl.deleteSync(fence);
  return !gl.isContextLost() && state !== gl.WAIT_FAILED;
}

/**
 * Reads pixels back without holding the page up. An ordinary `readPixels` stops
 * everything until the chip has caught up. `read` asks for them at once, giving
 * `readPixels` a place in the buffer; the bytes come when they are ready.
 */
export async function readLater(
  gl: WebGL2RenderingContext,
  bytes: number,
  read: () => void
) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_READ);
  read();
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  if (!(await chipIsDone(gl))) throw new Error("The graphics chip was lost");
  const data = new Uint8Array(bytes);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  gl.deleteBuffer(buffer);
  return data;
}
