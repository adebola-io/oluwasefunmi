import { Cell, type SourceCell } from "retend";
import classes from "./HomePage.module.css";

interface ExpressiveSwitchProps {
  expressive: SourceCell<boolean>;
}

/** The little switch in the intro: it turns the page's decoration on and off. */
export function ExpressiveSwitch(props: ExpressiveSwitchProps) {
  const { expressive } = props;
  const checked = Cell.derived(() => String(expressive.get()));
  const label = Cell.derived(() =>
    expressive.get() ? "Turn decoration off" : "Turn decoration on"
  );
  const toggle = () => {
    expressive.set(!expressive.get());
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label="Expressive"
      title={label}
      class={classes.chipToggle}
      onClick={toggle}
    >
      <span class={classes.chipToggleKnob} />
    </button>
  );
}
