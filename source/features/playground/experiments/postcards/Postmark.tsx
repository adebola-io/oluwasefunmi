import { Cell } from "retend";
import type { CityTrip } from "./useCityTrip";
import classes from "./Postmark.module.css";

interface PostmarkProps {
  name: string;
  country: string;
  trip: Cell<CityTrip | null>;
}

// The lines that run on from a postmark, to cancel the stamp beside it.
const WAVES = [30, 40, 50, 60, 70]
  .map((y) => `M 96 ${y} q 8 -5 16 0 t 16 0 t 16 0 t 16 0`)
  .join(" ");

/**
 * The round mark on a picked city's card. Its ring draws itself while the city
 * loads behind the card, and closes when there is somewhere to go.
 */
export function Postmark(props: PostmarkProps) {
  const { name, country, trip } = props;
  const mark = `postmark-${name.replace(/\W/g, "-")}`;
  const phase = Cell.derived(() => trip.get()?.phase.get() ?? "loading");
  const isReady = Cell.derived(() => {
    return phase.get() === "ready" && !trip.get()?.isWaiting.get();
  });
  const isFailed = Cell.derived(() => phase.get() === "failed");
  const ring = Cell.derived(() => ({
    "--undrawn": `${1 - (trip.get()?.progress.get() ?? 0)}`,
  }));
  const label = Cell.derived(() => {
    if (trip.get()?.isWaiting.get()) return "opening";
    return isReady.get() ? "enter" : "loading";
  });

  return (
    <div
      data-ready={isReady}
      data-failed={isFailed}
      aria-hidden="true"
      class={classes.postmark}
      style={ring}
    >
      <svg viewBox="0 0 160 100" aria-hidden="true">
        <defs>
          <path id={`${mark}-top`} d="M 17.5 50 A 32.5 32.5 0 0 1 82.5 50" />
          <path id={`${mark}-bottom`} d="M 11.6 50 A 38.4 38.4 0 0 0 88.4 50" />
        </defs>
        <circle cx="50" cy="50" r="49" class={classes.paper} />
        <circle cx="50" cy="50" r="45" class={classes.track} />
        <circle cx="50" cy="50" r="45" class={classes.ring} />
        <circle cx="50" cy="50" r="28" class={classes.inner} />
        <path d={WAVES} class={classes.waves} />
        <text class={classes.place}>
          <textPath href={`#${mark}-top`} startOffset="50%">
            {name}
          </textPath>
        </text>
        <text class={classes.place}>
          <textPath href={`#${mark}-bottom`} startOffset="50%">
            {country}
          </textPath>
        </text>
        <text x="50" y="54.5" class={classes.label}>
          {label}
        </text>
      </svg>
    </div>
  );
}
