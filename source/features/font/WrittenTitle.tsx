import { Cell, onConnected } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import { loadWriter, penColor } from "./loadWriter";
import classes from "./FontPage.module.css";

interface WrittenTitleProps {
  text: string;
}

/**
 * The page title, written out by the pen once the page has loaded. Without
 * JavaScript, or if the writer fails to load, the title is set in the font.
 */
export function WrittenTitle(props: WrittenTitleProps) {
  const { text } = props;
  const ref = Cell.source<HTMLElement | null>(null);

  onConnected(ref, (element) => {
    let cancelled = false;
    let pen: BusayomiPen | undefined;
    void loadWriter().then((writer) => {
      if (cancelled) {
        return;
      }
      if (!writer) {
        element.textContent = text;
        return;
      }
      const style = getComputedStyle(element);
      const fontSize = parseFloat(style.fontSize);
      pen = writer.write(element, text, {
        fontSize,
        lineHeight: parseFloat(style.lineHeight) / fontSize,
        color: penColor(),
        speed: 7,
        maxWidth: 0,
        delay: 200,
      });
    });
    return () => {
      cancelled = true;
      pen?.destroy();
    };
  });

  return (
    <div ref={ref} aria-hidden="true" class={classes.writtenTitle}>
      <noscript>{text}</noscript>
    </div>
  );
}
