import { Cell, For, If, type SourceCell } from "retend";
import type { JSX } from "retend/jsx-runtime";
import classes from "./InteractionPanel.module.css";
import { PanelToggleButton } from "./PanelToggleButton";

interface ModeOptionButtonProps {
  option: ModeOption;
  mode?: SourceCell<string>;
}

const ModeOptionButton = (props: ModeOptionButtonProps) => {
  const { option, mode } = props;
  const isActive = Cell.derived(() => mode?.get() === option.value);
  const handleClick = () => mode?.set(option.value);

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

export interface ModeOption {
  value: string;
  label: string;
  hint?: string;
}

export interface HeaderAction {
  icon: (props: { class?: unknown }) => JSX.Element;
  title: string;
  isActive?: Cell<boolean>;
  onClick: () => void;
}

export interface InteractionPanelProps {
  /** Controlled mode state - if not provided, mode section is hidden */
  mode?: SourceCell<string>;
  /** Available mode options */
  modeOptions?: ModeOption[];
  /** Optional title for the mode section */
  modeTitle?: string;
  /** Optional initial open state (defaults to true) */
  initialOpen?: boolean;
  /** Optional controlled open state */
  isOpen?: SourceCell<boolean>;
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
    modeOptions = [],
    modeTitle = "Interaction Mode",
    initialOpen = true,
    isOpen: controlledIsOpen,
    headerActions = [],
    children,
    dimmed,
    class: className,
    pulseToggle = false,
  } = props;

  const internalIsOpen = Cell.source(initialOpen);
  const isOpen = controlledIsOpen ?? internalIsOpen;
  const isHidden = Cell.derived(() => !isOpen.get());

  const currentHint = Cell.derived(() => {
    if (!mode || !modeOptions) return null;
    const currentMode = mode.get();
    const option = modeOptions.find((opt) => opt.value === currentMode);
    return option?.hint ?? null;
  });

  const toggleOpen = () => {
    if (controlledIsOpen) {
      controlledIsOpen.set(!controlledIsOpen.get());
    } else {
      internalIsOpen.set(!internalIsOpen.get());
    }
  };

  const hasModeSection = mode && modeOptions.length > 0;

  return (
    <div class={[classes.uiLayer, className]}>
      <div class={classes.headerActions}>
        {For(headerActions, (action) => {
          const Icon = action.icon;
          return (
            <button
              type="button"
              class={[
                classes.iconButton,
                { [classes.active]: action.isActive },
              ]}
              onClick={action.onClick}
              title={action.title}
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
          {If(hasModeSection ?? false, {
            true: () => (
              <div class={classes.section}>
                <h3>{modeTitle}</h3>
                <div class={classes.segmentedControl}>
                  {For(modeOptions, (option) => (
                    <ModeOptionButton option={option} mode={mode} />
                  ))}
                </div>
                {If(currentHint, {
                  true: (hint) => <p class={classes.modeHint}>{hint}</p>,
                  false: () => null,
                })}
              </div>
            ),
            false: () => null,
          })}

          {children}
        </div>
      </div>
    </div>
  );
};
