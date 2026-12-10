import { Cell, For, If } from "retend";
import { ModeSection } from "./ModeSection";
import type { JSX } from "retend/jsx-runtime";
import classes from "./InteractionPanel.module.css";
import { PanelToggleButton } from "./PanelToggleButton";

export interface ModeOption {
  value: string;
  label: string;
  hint?: string;
}

export type HeaderActionIconProps = { class?: unknown };

export interface HeaderAction {
  icon: (props: HeaderActionIconProps) => JSX.Element;
  title: string;
  isActive?: Cell<boolean>;
  onClick: () => void;
}

export interface InteractionPanelProps {
  /** Current mode - if not provided, mode section is hidden */
  mode?: Cell<string>;
  /** Called with the mode the user picks */
  onModeChange?: (mode: string) => void;
  /** Available mode options */
  modeOptions?: ModeOption[];
  /** Optional title for the mode section */
  modeTitle?: string;
  /** Optional initial open state (defaults to true) */
  initialOpen?: boolean;
  /** Optional controlled open state */
  isOpen?: Cell<boolean>;
  /** Called with the new open state when the toggle is pressed, if `isOpen` is controlled */
  onOpenChange?: (isOpen: boolean) => void;
  /** Additional header action buttons (besides settings toggle) */
  headerActions?: HeaderAction[];
  /** Optional additional content rendered below the mode selector */
  children?: JSX.Children;
  /** Whether the panel should be dimmed until hovered or focused */
  dimmed?: JSX.ValueOrCell<boolean>;
  /** Optional custom class for the UI layer */
  class?: unknown;
  /** Draws attention to the toggle button with a pulsing ring */
  pulseToggle?: JSX.ValueOrCell<boolean>;
}

export const InteractionPanel = (props: InteractionPanelProps) => {
  const {
    mode,
    onModeChange,
    modeOptions = [],
    modeTitle = "Interaction Mode",
    initialOpen = true,
    isOpen: controlledIsOpen,
    onOpenChange,
    headerActions = [],
    children,
    dimmed,
    class: className,
    pulseToggle = false,
  } = props;

  const internalIsOpen = Cell.source(initialOpen);
  const isOpen = controlledIsOpen ?? internalIsOpen;
  const isHidden = Cell.derived(() => !isOpen.get());

  const toggleOpen = () => {
    if (controlledIsOpen) {
      onOpenChange?.(!controlledIsOpen.get());
    } else {
      internalIsOpen.set(!internalIsOpen.get());
    }
  };

  const modeSection = mode && modeOptions.length > 0 ? { mode } : null;

  const handleModeSelect = (value: string) => onModeChange?.(value);

  return (
    <div class={[classes.uiLayer, className]}>
      <div class={classes.headerActions}>
        {For(headerActions, (action) => {
          const Icon = action.icon;
          return (
            <button
              type="button"
              title={action.title}
              class={[
                classes.iconButton,
                { [classes.active]: action.isActive },
              ]}
              onClick={action.onClick}
            >
              <Icon />
            </button>
          );
        })}
        <PanelToggleButton
          isOpen={isOpen}
          pulse={pulseToggle}
          onToggle={toggleOpen}
        />
      </div>

      <div
        class={[
          classes.controlsPanel,
          {
            [classes.controlsHidden]: isHidden,
            [classes.dimmed]: dimmed,
          },
        ]}
      >
        <div class={classes.scrollableContent}>
          {If(modeSection, (section) => (
            <ModeSection
              title={modeTitle}
              mode={section.mode}
              modeOptions={modeOptions}
              onModeChange={handleModeSelect}
            />
          ))}

          {children}
        </div>
      </div>
    </div>
  );
};
