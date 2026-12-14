import { If } from "retend";
import type { JSX } from "retend/jsx-runtime";
import { ArrowLeftIcon } from "@/components/icons/arrow-left";
import { useBackNavigation } from "@/components/layout/useBackNavigation";
import classes from "./PlaygroundLayout.module.css";

interface PlaygroundLayoutProps {
  title: string;
  hint?: string;
  /** Replaces the default label while the experiment has inner steps. */
  backLabel?: JSX.ValueOrCell<string>;
  /** Replaces the default action while the experiment has inner steps. */
  onBack?: () => void | Promise<void>;
  children: JSX.Template;
}

export function PlaygroundLayout(props: PlaygroundLayoutProps) {
  const { title, hint, backLabel, onBack, children } = props;
  // Back goes wherever the visitor came from (home, a note, another
  // experiment); landing here directly, it goes home.
  const back = useBackNavigation("/");
  const handleBack = () => (onBack ? onBack() : back.goBack());

  return (
    <>
      <header class={classes.header}>
        <button type="button" class={classes.backLink} onClick={handleBack}>
          <ArrowLeftIcon />
          <span>{backLabel ?? back.label}</span>
        </button>
        <h1 class={classes.title}>{title}</h1>
      </header>
      {children}
      {If(hint, () => (
        <div class={classes.hint}>{hint}</div>
      ))}
    </>
  );
}
