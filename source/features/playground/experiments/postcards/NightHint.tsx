import { Cell, onSetup } from "retend";
import { WrittenHint } from "../../components/WrittenHint";
import type { CityTrip } from "./useCityTrip";
import classes from "./NightHint.module.css";

// How long the day has the stage to itself, in milliseconds, once all of the
// city is there. It covers the slow drift closer and a good look round.
const DAY_FIRST = 10_000;

/**
 * Whether to tell the visitor about the night: when it is here to be seen, so
 * nobody is invited to something they then have to wait for, and after they
 * have had some time with the day.
 */
export function useNightHint(trip: CityTrip) {
  const hasHadDay = Cell.source(false);
  const isDayOut = Cell.derived(() => {
    return trip.phase.get() === "inside" && trip.isDayComplete.get();
  });
  const isShown = Cell.derived(() => {
    return isDayOut.get() && hasHadDay.get() && trip.isNightWaiting.get();
  });

  let timer = 0;

  // Each visit starts with the day again. The night may well arrive meanwhile.
  isDayOut.listen((isOut) => {
    window.clearTimeout(timer);
    hasHadDay.set(false);
    if (!isOut) return;
    timer = window.setTimeout(() => hasHadDay.set(true), DAY_FIRST);
  });

  onSetup(() => () => window.clearTimeout(timer));

  return isShown;
}

interface NightHintProps {
  /** The city's name. */
  name: string;
  isShown: Cell<boolean>;
  onWritten: () => void;
}

/** Points at the moon, in handwriting. */
export function NightHint(props: NightHintProps) {
  const { name, isShown, onWritten } = props;

  return (
    <div class={classes.corner}>
      <WrittenHint
        text={`Click here to\nsee ${name} at night`}
        ink="#fff"
        isShaded
        isShown={isShown}
        onWritten={onWritten}
      />
    </div>
  );
}
