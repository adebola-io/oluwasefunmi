import type { Cell } from "retend";
import type { JSX } from "retend/jsx-runtime";
import { SettingsIcon } from "@/components/icons/settings";
import classes from "./InteractionPanel.module.css";

/** The panel's open/close button, optionally pulsing to draw attention. */
interface PanelToggleButtonProps {
  isOpen: Cell<boolean>;
  pulse: JSX.ValueOrCell<boolean>;
  onToggle: () => void;
}

export const PanelToggleButton = (props: PanelToggleButtonProps) => {
  const { isOpen, pulse, onToggle } = props;

  return (
    <button
      type="button"
      class={[
        classes.iconButton,
        { [classes.active]: isOpen, [classes.pulsing]: pulse },
      ]}
      onClick={onToggle}
      title="Toggle Controls"
    >
      <SettingsIcon />
    </button>
  );
};
