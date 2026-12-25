import { Cell, onConnected } from "retend";
import type { BusayomiPen } from "@/vendor/busayomi-writer.js";
import { loadWriter, penColor } from "@/features/font/loadWriter";
import { ChristmasTree } from "./ChristmasTree";
import classes from "./HomePage.module.css";

const NAME_LINES = ["Oluwasefunmi,", "Software Engineer."];

/**
 * How the name appears:
 * - "waiting": the server's markup. The text is held back (a CSS fallback
 *   shows it after a moment if no script ever runs).
 * - "writing": the pen is writing it; the text stays for screen readers and
 *   selection, but only the pen's ink shows.
 * - "written": the pen has finished, or was skipped. The underline and
 *   spark are drawn once this is reached.
 * - "static": no pen (reduced motion, a return visit, or the writer failed
 *   to load): the text is shown set in the font, marks already drawn.
 */
export type NameState = "waiting" | "writing" | "written" | "static";

// The pen writes the name once per visit; coming back to home from an
// experiment shows it finished.
let hasWritten = false;

/**
 * The writer sizes its ink in pixels for the font size it was given. The
 * name's size follows the viewport, and the underline and spark are sized
 * in ems, so the ink is resized in ems too: it then scales with the name
 * (and stays on the marks) when the window is resized.
 */
function sizeInEms(ink: SVGSVGElement | HTMLCanvasElement, fontSize: number) {
  const { width, height } = ink.getBoundingClientRect();
  ink.style.width = `${width / fontSize}em`;
  ink.style.height = `${height / fontSize}em`;
}

interface PenMarksProps {
  state: Cell<NameState>;
}

function PenMarks(props: PenMarksProps) {
  const { state } = props;
  const svgRef = Cell.source<SVGSVGElement | null>(null);
  const drawn = Cell.derived(() => state.get() === "written");
  const settled = Cell.derived(() => state.get() === "static");

  // Retend's SVG types have no preserveAspectRatio prop; set it directly.
  onConnected(svgRef, (element) => {
    element.setAttribute("preserveAspectRatio", "none");
  });

  // Each stroke is drawn by animating its dash from the path's full length
  // (pathLength=1) to nothing. The spark strokes run outward from the comma.
  return (
    <svg
      ref={svgRef}
      viewBox="0 0 352 116"
      fill="none"
      stroke-width="5.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      class={[
        classes.pen,
        { [classes.penDrawn]: drawn, [classes.penSettled]: settled },
      ]}
    >
      <path
        pathLength={1}
        d="M1 93 C 75 88, 169 84, 248 85 C 200 87, 138 91, 94 98 C 117 98, 138 99, 141 102 C 142 104, 140 105, 138 106"
        class={classes.penUnderline}
      />
      <path pathLength={1} d="M261 34 L266 21" class={classes.penSpark} />
      <path pathLength={1} d="M272 38 L284 27" class={classes.penSpark} />
      <path pathLength={1} d="M276 52 L289 49" class={classes.penSpark} />
    </svg>
  );
}

interface HeroNameProps {
  state: Cell<NameState>;
  onNameState: (next: NameState) => void;
}

export function HeroName(props: HeroNameProps) {
  const { state, onNameState } = props;
  const inkRef = Cell.source<HTMLElement | null>(null);
  const writing = Cell.derived(() => state.get() === "writing");
  const written = Cell.derived(() => state.get() === "written");
  const settled = Cell.derived(() => state.get() === "static");
  const inked = Cell.derived(() => writing.get() || written.get());

  onConnected(inkRef, (ink) => {
    let cancelled = false;
    let pen: BusayomiPen | undefined;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (hasWritten || reduceMotion) {
      onNameState("static");
      return;
    }

    const write = async () => {
      // The pen's letters must line up with the font's (the marks are placed
      // against them), so wait for the font as well as the writer.
      const [writer] = await Promise.all([
        loadWriter(),
        document.fonts.load("50px Busayomi").catch(() => undefined),
      ]);
      if (cancelled) return;
      if (!writer) {
        onNameState("static");
        return;
      }

      const style = getComputedStyle(ink);
      const fontSize = parseFloat(style.fontSize);
      // "normal" (no stylesheet yet) would give the writer NaN.
      const lineHeight = parseFloat(style.lineHeight) / fontSize || 1.3;
      pen = writer.write(ink, NAME_LINES.join("\n"), {
        fontSize,
        lineHeight,
        color: penColor(),
        maxWidth: 0,
        // About 2.6s for both lines: quick enough not to keep anyone
        // waiting, slow enough to read as a hand writing.
        speed: 15,
        strokePause: 8,
        wordPause: 50,
        linePause: 180,
        delay: 150,
      });
      sizeInEms(pen.element, fontSize);
      onNameState("writing");
      await pen.finished;
      if (cancelled) return;
      hasWritten = true;
      onNameState("written");
    };

    void write();
    return () => {
      cancelled = true;
      pen?.destroy();
    };
  });

  return (
    <div class={classes.nameWrap}>
      <h1
        class={[
          classes.name,
          {
            [classes.nameInked]: inked,
            [classes.nameStatic]: settled,
          },
        ]}
      >
        {NAME_LINES[0]}
        <br />
        {NAME_LINES[1]}
      </h1>
      <div ref={inkRef} aria-hidden="true" class={classes.nameInk} />
      <PenMarks state={state} />
      <ChristmasTree nameState={state} />
    </div>
  );
}
