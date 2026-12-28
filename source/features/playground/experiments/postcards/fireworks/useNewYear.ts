import { Cell, onSetup } from "retend";
import { isNewYearIn, isNewYearNear } from "./newYear";

const LOOK_AGAIN = 10_000;

/** Whether it is January 1 in a place, also for those waiting for midnight. */
export function useNewYear(timeZone: string) {
  const isNewYear = Cell.source(isNewYearIn(timeZone));

  onSetup(() => {
    if (!isNewYearNear()) return;
    const timer = window.setInterval(
      () => isNewYear.set(isNewYearIn(timeZone)),
      LOOK_AGAIN
    );
    return () => window.clearInterval(timer);
  });

  return isNewYear;
}
