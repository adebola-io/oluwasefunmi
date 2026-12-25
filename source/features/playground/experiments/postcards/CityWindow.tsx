import { Cell } from "retend";
import type { CityTrip } from "./useCityTrip";
import classes from "./CityWindow.module.css";

interface CityWindowProps {
  name: string;
  trip: CityTrip;
}

/**
 * The sheet of glass over the page that a city is drawn on. It is clear until
 * the picked card opens, and never moves or changes size.
 */
export function CityWindow(props: CityWindowProps) {
  const { name, trip } = props;
  const isOpen = Cell.derived(() => {
    return ["opening", "inside", "leaving"].includes(trip.phase.get());
  });
  const isInside = Cell.derived(() => trip.phase.get() === "inside");
  const isOutside = Cell.derived(() => !isInside.get());

  return (
    <canvas
      ref={trip.canvasRef}
      data-open={isOpen}
      data-inside={isInside}
      aria-hidden={isOutside}
      aria-label={`${name} in 3D. Drag to look around, pinch or scroll to move closer.`}
      class={classes.window}
    />
  );
}
