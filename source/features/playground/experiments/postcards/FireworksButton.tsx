import { Cell, For } from "retend";
import type { CityTrip } from "./useCityTrip";
import classes from "./FireworksButton.module.css";

interface FireworksButtonProps {
  /** Whether this visitor has let off fireworks before, in any city. */
  hasFoundFireworks: Cell<boolean>;
  trip: CityTrip;
}

// The sparks that fly off the button, by the way they go.
const SPARKS = Array.from({ length: 9 }, (_, i) => `${i * 40 + 12}deg`);

/** Only around the new year: lets off the city's fireworks, by night. */
export function FireworksButton(props: FireworksButtonProps) {
  const { hasFoundFireworks, trip } = props;
  const { isCelebrating } = trip;
  const isShown = Cell.derived(() => {
    return trip.phase.get() === "inside" && trip.areFireworksReady.get();
  });
  const isHidden = Cell.derived(() => !isShown.get());
  // Fizzes until somebody finds out what it does.
  const isFizzing = Cell.derived(() => {
    return isShown.get() && !hasFoundFireworks.get();
  });
  const label = Cell.derived(() => {
    return isCelebrating.get() ? "Stop the fireworks" : "Let off fireworks";
  });

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={isHidden}
      data-shown={isShown}
      data-fizzing={isFizzing}
      data-celebrating={isCelebrating}
      class={classes.button}
      onClick={trip.toggleFireworks}
    >
      {For(SPARKS, (turn) => (
        <i aria-hidden="true" class={classes.spark} style={{ rotate: turn }} />
      ))}
      <svg aria-hidden="true" viewBox="0 0 24 24" class={classes.burst}>
        <path d="M3.5 21.2c1.2-4.4 3.8-7.6 7.4-9.4" class={classes.tail} />
        <path
          d="M14.2 6.6 14.2 2.8M16.0 7.4 18.0 5.4M16.8 9.2 20.6 9.2M16.0 11.0 18.0 13.0M14.2 11.8 14.2 15.6M11.6 9.2 7.8 9.2M12.4 7.4 10.4 5.4"
          class={classes.rays}
        />
      </svg>
    </button>
  );
}
