import { Cell, onSetup } from "retend";
import { WrittenHint } from "@/features/playground/components/WrittenHint";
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
 * A handwritten "Click here to view a painting" with an arrow to the
 * Collection button, written in Busayomi after the wheel's entrance.
 */
export function CollectionHint(props: CollectionHintProps) {
  const { dismissed, onWritten } = props;
  const hasWheelLanded = Cell.source(false);
  const isShown = Cell.derived(() => hasWheelLanded.get() && !dismissed.get());

  onSetup(() => {
    void waitForWheelEntrance().then(() => hasWheelLanded.set(true));
  });

  return (
    <div class={classes.corner}>
      <WrittenHint
        text={HINT_TEXT}
        ink="#d6d3d1"
        isShown={isShown}
        onWritten={onWritten}
      />
    </div>
  );
}
