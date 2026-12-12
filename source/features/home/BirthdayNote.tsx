import { Cell, If, onConnected } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import { loadWriter } from "@/features/font/loadWriter";
import { isBirthday } from "./birthday";
import type { NameState } from "./HeroName";
import classes from "./HomePage.module.css";

const BIRTHDAY_NOTE = "it's my birthday!";

interface BirthdayNoteProps {
  nameState: Cell<NameState>;
}

/**
 * On June 28 the pen adds a note beside the contact button, in the pen's
 * blue, once the name and its marks are done.
 */
export function BirthdayNote(props: BirthdayNoteProps) {
  const { nameState } = props;
  const ref = Cell.source<HTMLElement | null>(null);
  const active = Cell.source(false);

  onConnected(ref, (element) => {
    if (!isBirthday()) return;
    active.set(true);
    let pen: BusayomiPen | undefined;
    let cancelled = false;

    const write = async () => {
      const writer = await loadWriter();
      if (cancelled) return;
      const color = getComputedStyle(document.documentElement)
        .getPropertyValue("--color-v3-pen")
        .trim();
      if (!writer) {
        element.textContent = BIRTHDAY_NOTE;
        return;
      }
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      pen = writer.write(element, BIRTHDAY_NOTE, {
        fontSize: parseFloat(getComputedStyle(element).fontSize),
        color,
        maxWidth: 0,
        speed: 11,
        // After the underline and spark have had their moment.
        delay: reduceMotion ? 0 : 500,
      });
    };

    const start = (state: NameState) => {
      if (state === "written" || state === "static") void write();
    };
    const current = nameState.get();
    if (current === "written" || current === "static") start(current);
    else {
      const stop = nameState.listen((state) => {
        if (state !== "written" && state !== "static") return;
        stop();
        start(state);
      });
    }

    return () => {
      cancelled = true;
      pen?.destroy();
    };
  });

  return (
    <>
      <span ref={ref} class={classes.birthdayNote} aria-hidden="true" />
      {If(active, () => (
        <span class={classes.visuallyHidden}>{BIRTHDAY_NOTE}</span>
      ))}
    </>
  );
}
