import { Cell } from "retend";
import classes from "./HomePage.module.css";

interface ExpressiveSwitchProps {
  expressive: Cell<boolean>;
  onToggle: () => void;
}

/** The little switch in the intro: it turns the page's decoration on and off. */
export function ExpressiveSwitch(props: ExpressiveSwitchProps) {
  const { expressive, onToggle } = props;
  const checked = Cell.derived(() => String(expressive.get()));
  const label = Cell.derived(() =>
    expressive.get() ? "Turn decoration off" : "Turn decoration on"
  );

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Expressive"
      title={label}
      class={classes.chipToggle}
      onClick={onToggle}
    >
      <span class={classes.chipToggleKnob} />
    </button>
  );
}
