import { Cell, onSetup } from "retend";
import { isNewYearIn, isNewYearNear } from "./newYear";

const LOOK_AGAIN = 10_000;

/** Whether a place is seeing in the new year, also for those waiting for it. */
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
