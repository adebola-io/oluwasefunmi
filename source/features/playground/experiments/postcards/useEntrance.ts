import { Cell, onConnected } from "retend";

/**
 * - waiting: the cards lie unseen where they start, and are painted.
 * - rising: the pile comes up, with only its top card to be seen.
 * - stacked: at rest for a moment, while the cards below are drawn.
 * - scattering: every card goes to its own spot.
 * - settled: all have landed. Their pictures may load.
 */
export type EntrancePhase =
  | "waiting"
  | "rising"
  | "stacked"
  | "scattering"
  | "settled";

// Frames further apart than this mean the browser is still busy drawing.
const LATE_FRAME = 40;
// How long at most to wait for it, in milliseconds.
const LONGEST_WAIT = 700;

const nextFrame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));

/**
 * Resolves once frames arrive on time again. Whatever is heavy then happens
 * while nothing moves; a movement that starts too early would be partly over by
 * the time the browser can show it, which looks like a jump to the end.
 */
async function catchUp() {
  let last = await nextFrame();
  const giveUp = last + LONGEST_WAIT;
  for (let onTime = 0; onTime < 2 && last < giveUp; ) {
    const now = await nextFrame();
    onTime = now - last < LATE_FRAME ? onTime + 1 : 0;
    last = now;
  }
}

/** Resolves once every card has finished the movement it is making. */
async function waitForCards(table: HTMLElement) {
  const movements = table
    .getAnimations({ subtree: true })
    .filter((animation) => {
      return animation instanceof CSSAnimation;
    });
  await Promise.allSettled(movements.map((movement) => movement.finished));
}

/** Leads the cards through their entrance, one step after the other. */
export function useEntrance(tableRef: Cell<HTMLElement | null>) {
  const phase = Cell.source<EntrancePhase>("waiting");

  onConnected(tableRef, (table) => {
    let isGone = false;
    const enter = async () => {
      await catchUp();
      for (const movement of ["rising", "scattering"] as const) {
        if (isGone) return;
        phase.set(movement);
        await nextFrame();
        await waitForCards(table);
        if (isGone) return;
        phase.set(movement === "rising" ? "stacked" : "settled");
        await catchUp();
      }
    };
    void enter();
    return () => {
      isGone = true;
    };
  });

  return phase;
}
