import { Cell, If, onConnected, onSetup } from "retend";
import { isBirthday } from "./birthday";
import classes from "./HomePage.module.css";

// Once per page load: coming back to home from an experiment does not
// launch the balloons again.
let hasRun = false;

interface WorkerCompleteMessage {
  type: "complete";
}

/** The pen's palette: the soft blue, the ink, and two light party tints. */
const readPalette = () => {
  const style = getComputedStyle(document.documentElement);
  const colors = [
    "--color-v3-pen",
    "--text-primary",
    "--color-v3-party-sky",
    "--color-v3-party-lilac",
  ]
    .map((name) => style.getPropertyValue(name).trim())
    .filter(Boolean);
  return colors.length > 0 ? colors : ["#7c9bf2", "#e0ebfd"];
};

const readSize = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
  ratio: Math.min(window.devicePixelRatio, 2),
});

const startCelebration = (canvas: HTMLCanvasElement) => {
  if (!("transferControlToOffscreen" in canvas)) return;

  const worker = new Worker(
    new URL("./BirthdayCelebration.worker.ts", import.meta.url),
    { type: "module" }
  );
  const offscreen = canvas.transferControlToOffscreen();
  const resize = () => {
    worker.postMessage({ type: "resize", ...readSize() });
  };
  const finish = () => {
    window.removeEventListener("resize", resize);
    worker.terminate();
    canvas.remove();
  };

  worker.onmessage = (event: MessageEvent<WorkerCompleteMessage>) => {
    if (event.data.type === "complete") finish();
  };
  worker.postMessage(
    { type: "start", canvas: offscreen, palette: readPalette(), ...readSize() },
    [offscreen]
  );
  window.addEventListener("resize", resize);

  return () => {
    worker.postMessage({ type: "stop" });
    finish();
  };
};

/**
 * June 28: pen-drawn balloons drift up the page while doodle confetti
 * sprays in from the bottom corners. It runs once, off the main thread,
 * and leaves nothing behind.
 */
export function BirthdayCelebration() {
  const show = Cell.source(false);
  const canvasRef = Cell.source<HTMLCanvasElement | null>(null);

  // Checked after hydration, so the prerendered page never depends on the
  // build's date.
  onSetup(() => {
    if (hasRun || !isBirthday()) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    hasRun = true;
    show.set(true);
  });

  onConnected(canvasRef, (canvas) => startCelebration(canvas));

  return If(show, () => (
    <canvas ref={canvasRef} aria-hidden="true" class={classes.celebration} />
  ));
}
