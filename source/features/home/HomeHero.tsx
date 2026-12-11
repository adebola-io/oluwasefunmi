import { Cell, onConnected, onSetup } from "retend";
import classes from "./HomePage.module.css";

function PenMark() {
  const shown = Cell.source(false);
  const svgRef = Cell.source<SVGSVGElement | null>(null);

  // The pen is positioned for Busayomi's metrics, so it only appears once
  // that font has loaded (with a timeout fallback if it never does).
  onSetup(() => {
    let cancelled = false;
    const show = () => {
      if (!cancelled) {
        shown.set(true);
      }
    };
    document.fonts.load("50px Busayomi").then(show, show);
    const timer = window.setTimeout(show, 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  });
  // Retend's SVG types have no preserveAspectRatio prop; set it directly.
  onConnected(svgRef, (element) => {
    element.setAttribute("preserveAspectRatio", "none");
  });

  return (
    <svg
      ref={svgRef}
      class={[classes.pen, { [classes.penShown]: shown }]}
      viewBox="0 0 352 116"
      fill="none"
      style={{ stroke: "var(--color-v3-pen)" }}
      stroke-width="5.4"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M1 93 C 75 88, 169 84, 248 85 C 200 87, 138 91, 94 98 C 117 98, 138 99, 141 102 C 142 104, 140 105, 138 106" />
      <path d="M266 21 L261 34" />
      <path d="M284 27 L272 38" />
      <path d="M289 49 L276 52" />
    </svg>
  );
}

export function HomeHero() {
  return (
    <header class={classes.hero}>
      <div class={classes.nameWrap}>
        <h1 class={classes.name}>
          Oluwasefunmi,
          <br />
          Software Engineer.
        </h1>
        <PenMark />
      </div>

      <div class={classes.intro}>
        <p>
          I am Sefunmi{" "}
          <span class={classes.chipPhoto} aria-hidden="true">
            <img src="/images/home/portrait.jpg" alt="" />
          </span>
          . I work on{" "}
          <span class={classes.chipToggle} aria-hidden="true">
            <span />
          </span>{" "}
          expressive interfaces and useful web products.
        </p>
        <p>
          I am focused mostly on{" "}
          <span class={classes.chipKeys} aria-hidden="true">
            <svg
              width="26"
              height="11"
              viewBox="0 0 32 14"
              fill="none"
              style={{ stroke: "var(--text-secondary)" }}
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <rect x="1" y="4.5" width="8" height="5" rx="1.5" />
              <path d="M9 7h6M15 3v8M15 3h6M15 11h6" />
              <rect x="21" y="0.8" width="10" height="4.4" rx="1.5" />
              <rect
                x="21"
                y="8.8"
                width="10"
                height="4.4"
                rx="1.5"
                style={{ fill: "var(--text-secondary)" }}
              />
            </svg>
          </span>{" "}
          frontend systems, motion, devtools and interaction-heavy experiments.
        </p>
      </div>

      <div class={classes.contactWrap}>
        <a class={classes.contact} href="mailto:adebolaakomolafe@gmail.com">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m22 7l-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
            <rect width="20" height="16" x="2" y="4" rx="2" />
          </svg>
          <span>Contact me</span>
        </a>
      </div>
    </header>
  );
}
