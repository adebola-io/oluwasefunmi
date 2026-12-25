// Tactile enamel coach liveries + soft contact ambient-occlusion sprite.
// All board surfaces, wood grain, anodized matte deck, studio area reflections,
// and real-time soft moving shadows are rendered procedurally in WebGL so
// quality stays razor-sharp even at 180x close-up zoom with minimal VRAM.

/** Four vibrant glossy enamel passenger coach liveries matching the reference. */
export const COACH_PALETTE = [
  // 0: Vermilion Red
  { body: [0.76, 0.18, 0.13] as const },
  // 1: Marigold Gold
  { body: [0.88, 0.61, 0.11] as const },
  // 2: Cobalt Blue
  { body: [0.11, 0.39, 0.72] as const },
  // 3: Emerald Green
  { body: [0.1, 0.52, 0.29] as const },
] as const;

/** Tiny 64x32 soft oval contact AO sprite placed directly under each car. */
export function bakeShadowCanvas(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext("2d")!;
  ctx.save();
  ctx.translate(32, 16);
  ctx.scale(1, 0.46);
  const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 29.5);
  g.addColorStop(0, "rgba(0, 0, 0, 0.78)");
  g.addColorStop(0.55, "rgba(0, 0, 0, 0.36)");
  g.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 29.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return canvas;
}
