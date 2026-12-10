import { Cell, For, If } from "retend";
import type { ModeOption } from "./InteractionPanel";
import classes from "./InteractionPanel.module.css";

interface ModeOptionButtonProps {
  option: ModeOption;
  mode: Cell<string>;
  onSelect: (mode: string) => void;
}

const ModeOptionButton = (props: ModeOptionButtonProps) => {
  const { option, mode, onSelect } = props;
  const isActive = Cell.derived(() => mode.get() === option.value);
  const handleClick = () => onSelect(option.value);

  return (
    <button
      type="button"
      class={[classes.segmentButton, { [classes.activeSegment]: isActive }]}
      onClick={handleClick}
    >
      {option.label}
    </button>
  );
};

interface ModeSectionProps {
  title: string;
  mode: Cell<string>;
  modeOptions: ModeOption[];
  onModeChange: (mode: string) => void;
}

export const ModeSection = (props: ModeSectionProps) => {
  const { title, mode, modeOptions, onModeChange } = props;
  const currentHint = Cell.derived(() => {
    const currentMode = mode.get();
    const option = modeOptions.find((opt) => opt.value === currentMode);
    return option?.hint ?? null;
  });

  return (
    <div class={classes.section}>
      <h3>{title}</h3>
      <div class={classes.segmentedControl}>
        {For(modeOptions, (option) => (
          <ModeOptionButton
            option={option}
            mode={mode}
            onSelect={onModeChange}
          />
        ))}
      </div>
      {If(currentHint, {
        true: (hint) => <p class={classes.modeHint}>{hint}</p>,
        false: () => null,
      })}
    </div>
  );
};
