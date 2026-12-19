import { Cell, If } from "retend";
import classes from "../TrainWindow.module.css";

interface HoldButtonProps {
  isHeld: Cell<boolean>;
  onToggle: () => void;
}

/** Brings the train to a stop so you can take in the view, and sets it off again. */
export function HoldButton(props: HoldButtonProps) {
  const { isHeld, onToggle } = props;
  const label = Cell.derived(() => (isHeld.get() ? "Go" : "Stop"));

  return (
    <button type="button" class={classes.hold} onClick={onToggle}>
      <svg viewBox="0 0 16 16" aria-hidden="true" class={classes.holdIcon}>
        {If(isHeld, {
          true: () => <path d="M4.5 2.8v10.4L13 8z" />,
          false: () => <path d="M4 3h2.8v10H4zM9.2 3H12v10H9.2z" />,
        })}
      </svg>
      <span>{label}</span>
    </button>
  );
}
