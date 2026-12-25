import { Cell, For } from "retend";
import type { CityTrip } from "./useCityTrip";
import classes from "./CityCredits.module.css";

interface CityCreditsProps {
  credits: string[];
  trip: CityTrip;
}

/** Who made the data and models a city is built from. */
export function CityCredits(props: CityCreditsProps) {
  const { credits, trip } = props;
  const isInside = Cell.derived(() => trip.phase.get() === "inside");

  return (
    <details data-shown={isInside} class={classes.credits}>
      <summary>Credits</summary>
      <ul>
        {For(credits, (line) => (
          <li>{line}</li>
        ))}
      </ul>
    </details>
  );
}
