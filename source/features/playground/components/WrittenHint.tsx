import { Cell, onConnected } from "retend";
import { loadWriter } from "@/features/font/loadWriter";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import classes from "./WrittenHint.module.css";

interface WrittenHintProps {
  text: string;
  /** Any CSS colour. */
  ink: string;
  /** Darkens what is behind the words, for ink over a picture. */
  isShaded?: boolean;
  /** Written the first time this is true, and faded out while it is not. */
  isShown: Cell<boolean>;
  /** Called once the text and arrow have been drawn. */
  onWritten?: () => void;
}

/**
 * A few words in Busayomi's handwriting under a round button in the top right
 * corner, with an arrow up to it. `--button-top` and `--button-right` say where
 * the button is.
 */
export function WrittenHint(props: WrittenHintProps) {
  const { text, ink, isShaded = false, isShown, onWritten } = props;
  const textRef = Cell.source<HTMLElement | null>(null);
  const hasStarted = Cell.source(false);
  const isArrowDrawn = Cell.source(false);
  const isHidden = Cell.derived(() => !hasStarted.get() || !isShown.get());

  onConnected(textRef, (element) => {
    let isGone = false;
    let pen: BusayomiPen | undefined;

    const write = async () => {
      if (hasStarted.peek() || !isShown.peek()) return;
      const writer = await loadWriter();
      if (!writer || isGone || hasStarted.peek() || !isShown.peek()) return;

      const isSmall = window.matchMedia("(max-width: 40rem)").matches;
      hasStarted.set(true);
      pen = writer.write(element, text, {
        fontSize: isSmall ? 17 : 19,
        color: ink,
        align: "right",
        maxWidth: 0,
        speed: 32,
        lineHeight: 1.25,
        wordPause: 10,
        linePause: 60,
      });
      await pen.finished;
      if (isGone) return;
      isArrowDrawn.set(true);
      // Roughly when the arrowhead lands (see the arrow transitions).
      window.setTimeout(() => !isGone && onWritten?.(), 450);
    };

    void write();
    const stopListening = isShown.listen(() => void write());
    return () => {
      isGone = true;
      stopListening();
      pen?.destroy();
    };
  });

  return (
    <div
      data-hidden={isHidden}
      data-shaded={isShaded}
      aria-hidden="true"
      class={classes.hint}
      style={{ color: ink }}
    >
      <svg
        data-drawn={isArrowDrawn}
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
