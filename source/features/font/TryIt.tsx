import { Cell, onConnected, type SourceCell } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import { ReplayIcon } from "@/components/icons/replay";
import { PANGRAM } from "./fontData";
import { loadWriter, penColor } from "./loadWriter";
import classes from "./FontPage.module.css";

interface TryItFormProps {
  text: SourceCell<string>;
  outputRef: SourceCell<HTMLElement | null>;
  onInput: (event: Event) => void;
  onSubmit: () => void;
  onReplay: () => void;
}

/** The width text can use inside an element, without its padding. */
function contentWidth(element: HTMLElement) {
  const style = getComputedStyle(element);
  const padding =
    parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
  return Math.floor(element.clientWidth - padding);
}

function TryItForm(props: TryItFormProps) {
  const { text, outputRef, onInput, onSubmit, onReplay } = props;

  return (
    <section aria-label="Try Busayomi" class={classes.section}>
      <form class={classes.card} onSubmit--prevent={onSubmit}>
        <div class={classes.inputRow}>
          <input
            type="text"
            value={text}
            maxlength="90"
            aria-label="Text to write in Busayomi"
            spellcheck="false"
            class={classes.input}
            onInput={onInput}
          />
          <button
            type="button"
            title="Replay"
            aria-label="Replay"
            class={classes.iconButton}
            onClick={onReplay}
          >
            <ReplayIcon />
          </button>
        </div>
        <div ref={outputRef} class={classes.output} />
      </form>
    </section>
  );
}

/** A text field; whatever is typed is written out by the pen. */
export function TryIt() {
  const text = Cell.source(PANGRAM);
  const outputRef = Cell.source<HTMLElement | null>(null);
  let rewrite: (() => void) | undefined;
  let replay: (() => void) | undefined;
  let timer: number | undefined;

  const handleInput = (event: Event) => {
    text.set((event.currentTarget as HTMLInputElement).value);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      rewrite?.();
    }, 350);
  };
  // Enter would submit the form and reload the page; write the text now instead.
  // (The form's --prevent modifier stops the submit; this just writes.)
  const handleSubmit = () => {
    window.clearTimeout(timer);
    rewrite?.();
  };
  const handleReplay = () => {
    replay?.();
  };

  onConnected(outputRef, (element) => {
    let cancelled = false;
    let pen: BusayomiPen | undefined;
    let writtenWidth = 0;

    // When the box changes width (rotating a phone, resizing a window), re-wrap
    // the text at the new width and show it finished rather than writing it again.
    const observer = new ResizeObserver(() => {
      const width = contentWidth(element);
      if (!pen || width === writtenWidth) {
        return;
      }
      rewrite?.();
      pen?.finish();
    });
    observer.observe(element);

    void loadWriter().then((writer) => {
      if (cancelled) {
        return;
      }
      if (!writer) {
        rewrite = () => {
          element.textContent = text.get();
        };
        rewrite();
        return;
      }
      rewrite = () => {
        pen?.destroy();
        writtenWidth = contentWidth(element);
        // The box's own font size (set in the stylesheet per layout).
        const fontSize = parseFloat(getComputedStyle(element).fontSize);
        pen = writer.write(element, text.get().trim() || " ", {
          fontSize,
          color: penColor(),
          speed: 9,
          lineHeight: 1.45,
          maxWidth: writtenWidth,
        });
      };
      replay = () => {
        pen?.restart();
      };
      rewrite();
    });

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(timer);
      pen?.destroy();
    };
  });

  return (
    <TryItForm
      text={text}
      outputRef={outputRef}
      onInput={handleInput}
      onSubmit={handleSubmit}
      onReplay={handleReplay}
    />
  );
}
