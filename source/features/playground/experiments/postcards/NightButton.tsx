import { Cell } from "retend";
import { NightHint, useNightHint } from "./NightHint";
import type { CityTrip } from "./useCityTrip";
import classes from "./NightButton.module.css";

interface NightButtonProps {
  /** The city's name. */
  name: string;
  trip: CityTrip;
}

/** Turns day into night, and back. There only while you are in the city. */
export function NightButton(props: NightButtonProps) {
  const { name, trip } = props;
  const { isNight, isLighting } = trip;
  const isPointedAt = Cell.source(false);
  const isHintWanted = useNightHint(trip);
  // The fireworks sit where it would be written, and show the night as well.
  const isHintShown = Cell.derived(() => {
    return isHintWanted.get() && !trip.areFireworksReady.get();
  });
  // Pulses once the hint has pointed at it, until it is pressed.
  const isPulsing = Cell.derived(() => {
    return isPointedAt.get() && isHintShown.get();
  });
  const isInside = Cell.derived(() => trip.phase.get() === "inside");
  const isOutside = Cell.derived(() => !isInside.get());
  const label = Cell.derived(() => {
    return isNight.get() ? "Switch to day" : "Switch to night";
  });

  const handleHintWritten = () => isPointedAt.set(true);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={isOutside}
        data-shown={isInside}
        data-night={isNight}
        data-lighting={isLighting}
        data-pulsing={isPulsing}
        class={classes.button}
        onPointerEnter={trip.prepareNight}
        onClick={trip.toggleNight}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" class={classes.sun}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.64 5.64l1.06 1.06M17.3 17.3l1.06 1.06M18.36 5.64 17.3 6.7M6.7 17.3l-1.06 1.06" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 24 24" class={classes.moon}>
          <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
        </svg>
      </button>
      <NightHint
        name={name}
        isShown={isHintShown}
        onWritten={handleHintWritten}
      />
    </>
  );
}
