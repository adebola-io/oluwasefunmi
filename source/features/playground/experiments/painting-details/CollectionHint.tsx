import { Cell, onConnected } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import classes from "./CollectionHint.module.css";

interface CollectionHintProps {
  /** True once the collection is open or a painting is selected. */
  dismissed: Cell<boolean>;
  /** Called once the text and arrow have been drawn. */
  onWritten?: () => void;
}

const HINT_TEXT = "Click here to\nview a painting";
const ENTRANCE_ANIMATION = "to-offset-start";

const nextFrame = () => {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
};

/**
 * Resolves once the wheel's paintings have finished flying into place. The
 * wheel can mount a little after this component, so give it up to ~2s to
 * start before giving up and showing the hint anyway.
 */
async function waitForWheelEntrance() {
  for (let frame = 0; frame < 120; frame++) {
    const entrance = document.getAnimations().filter((animation) => {
      return (
        animation instanceof CSSAnimation &&
        animation.animationName === ENTRANCE_ANIMATION
      );
    });
    if (entrance.length) {
      await Promise.allSettled(entrance.map((animation) => animation.finished));
      return;
    }
    await nextFrame();
  }
}

/**
 * The writer is browser-only (it reads `self`), so load it on demand. It's a
 * UMD script: the production build wraps it as CommonJS and hands it back as
 * the default export, while the dev server runs it as a plain script that
 * sets a global. Accept either.
 */
async function loadWriter() {
  const module = await import("@/vendor/busayomi-writer.js");
  return module.default ?? globalThis.BusayomiWriter;
}

/**
 * A handwritten "Click here to view a painting" with an arrow to the
 * Collection button, written in Busayomi after the wheel's entrance.
 */
export function CollectionHint(props: CollectionHintProps) {
  const { dismissed, onWritten } = props;
  const textRef = Cell.source<HTMLElement | null>(null);
  const started = Cell.source(false);
  const arrowDrawn = Cell.source(false);
  const isHidden = Cell.derived(() => !started.get() || dismissed.get());

  onConnected(textRef, (element) => {
    let cancelled = false;
    let pen: BusayomiPen | undefined;

    const write = async () => {
      await waitForWheelEntrance();
      if (cancelled || dismissed.get()) return;
      const writer = await loadWriter();
      if (!writer || cancelled || dismissed.get()) return;

      const isSmall = window.matchMedia("(max-width: 40rem)").matches;
      started.set(true);
      pen = writer.write(element, HINT_TEXT, {
        fontSize: isSmall ? 17 : 19,
        color: "#d6d3d1",
        align: "right",
        speed: 32,
        lineHeight: 1.25,
        wordPause: 10,
        linePause: 60,
      });
      await pen.finished;
      if (cancelled) return;
      arrowDrawn.set(true);
      // Roughly when the arrowhead lands (see the arrow transitions).
      window.setTimeout(() => !cancelled && onWritten?.(), 450);
    };

    void write();
    return () => {
      cancelled = true;
      pen?.destroy();
    };
  });

  return (
    <div data-hidden={isHidden} aria-hidden="true" class={classes.hint}>
      <svg
        data-drawn={arrowDrawn}
        viewBox="0 0 40 44"
        aria-hidden="true"
        class={classes.arrow}
      >
        {/* Curves up from the text and arrives pointing straight up at
            (30, 3), which the CSS lines up under the button's centre. */}
        <path pathLength={1} d="M5 42 C 6 27, 30 25, 30 3" />
        <path pathLength={1} d="M24.5 9.5 L 30 3 L 35.5 9.5" />
      </svg>
      <div ref={textRef} class={classes.text} />
    </div>
  );
}
