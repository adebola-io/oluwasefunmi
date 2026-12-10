import { Cell } from "retend";
import classes from "./CurvedCssSolid.module.css";

interface RangeControlProps {
  id: string;
  label: string;
  min: string;
  max: string;
  step?: string;
  value: Cell<number>;
  onChange: (value: number) => void;
}

export function RangeControl(props: RangeControlProps) {
  const { id, label, min, max, step, value, onChange } = props;
  const inputValue = Cell.derived(() => String(value.get()));

  const handleInput = (event: Event) => {
    onChange((event.currentTarget as HTMLInputElement).valueAsNumber);
  };

  return (
    <div class={classes.controlRow}>
      <label for={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={inputValue}
        class={classes.slider}
        onInput={handleInput}
      />
      <span class={classes.valueDisplay}>{value}</span>
    </div>
  );
}
