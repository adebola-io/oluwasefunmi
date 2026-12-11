import { Cell, For, onConnected } from "retend";

// Faint background doodles from the doop home design (1280x832 stage,
// sliced to cover any viewport). Paths copied from the design frame.
interface DoodlePath {
  t: string;
  d: string;
  sw?: string;
}

const DOODLES: DoodlePath[] = [
  {
    t: "translate(75 106) rotate(-11) scale(0.51)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(361 95) rotate(-17) scale(0.51)",
    d: "M-40 10 c 20 -10, 30 -30, 15 -32 c -15 -2, -10 30, 15 30 c 25 0, 30 -30, 15 -32 c -15 -2, -10 30, 15 30 c 20 0, 30 -12, 40 -20",
  },
  {
    t: "translate(646 32) rotate(-15) scale(0.66)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(798 33) rotate(-5) scale(0.44)",
    d: "M3 -4 c 6 -2, 10 4, 6 9 c -6 7, -18 2, -18 -8 c 0 -14, 18 -20, 28 -10 c 12 12, 4 32, -14 34 c -22 2, -36 -16, -30 -34",
  },
  {
    t: "translate(933 55) rotate(31) scale(0.89)",
    d: "M0 -14 L 2 -2 L 14 0 L 2 2 L 0 14 L -2 2 L -14 0 L -2 -2 Z",
  },
  {
    t: "translate(35 189) rotate(1) scale(0.64)",
    d: "M0 -12 L 12 10 L -12 10 Z",
  },
  {
    t: "translate(317 177) rotate(-33) scale(0.49)",
    d: "M-18 0 c -6 -14, 10 -24, 22 -16 c 6 -12, 26 -10, 28 4 c 14 2, 14 22, 0 24 c -6 10, -24 10, -30 2 c -14 4, -26 -8, -20 -14 Z",
  },
  {
    t: "translate(448 186) rotate(15) scale(0.52)",
    d: "M3 -4 c 6 -2, 10 4, 6 9 c -6 7, -18 2, -18 -8 c 0 -14, 18 -20, 28 -10 c 12 12, 4 32, -14 34 c -22 2, -36 -16, -30 -34",
  },
  {
    t: "translate(636 185) rotate(-24) scale(0.66)",
    d: "M-9 0 a 9 9 0 1 1 18 0 a 9 9 0 1 1 -18 0",
  },
  {
    t: "translate(1189 225) rotate(-11) scale(0.51)",
    d: "M-30 0 c 0 -22, 58 -24, 60 -2 c 2 22, -56 26, -60 4 c -1 -12, 20 -20, 38 -18",
  },
  {
    t: "translate(63 664) rotate(-13) scale(0.67)",
    d: "M-24 7 l 12 -14 l 12 14 l 12 -14 l 12 14",
  },
  {
    t: "translate(250 599) rotate(-26) scale(0.54)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(385 605) rotate(17) scale(0.40)",
    d: "M3 -4 c 6 -2, 10 4, 6 9 c -6 7, -18 2, -18 -8 c 0 -14, 18 -20, 28 -10 c 12 12, 4 32, -14 34 c -22 2, -36 -16, -30 -34",
  },
  {
    t: "translate(453 603) rotate(-19) scale(0.76)",
    d: "M0 -9 v 18 M -9 0 h 18",
  },
  {
    t: "translate(896 650) rotate(-18) scale(0.78)",
    d: "M-16 2 h .1 M 0 0 h .1 M 16 -2 h .1",
    sw: "5",
  },
  {
    t: "translate(39 734) rotate(-30) scale(0.54)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(230 787) rotate(8) scale(0.94)",
    d: "M0 -12 L 12 10 L -12 10 Z",
  },
  {
    t: "translate(366 804) rotate(-32) scale(0.93)",
    d: "M0 -9 v 18 M -9 0 h 18",
  },
  {
    t: "translate(496 780) rotate(-34) scale(0.49)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(595 782) rotate(7) scale(0.63)",
    d: "M-18 0 c -6 -14, 10 -24, 22 -16 c 6 -12, 26 -10, 28 4 c 14 2, 14 22, 0 24 c -6 10, -24 10, -30 2 c -14 4, -26 -8, -20 -14 Z",
  },
  {
    t: "translate(790 777) rotate(34) scale(0.74)",
    d: "M-24 7 l 12 -14 l 12 14 l 12 -14 l 12 14",
  },
  {
    t: "translate(1011 779) rotate(-21) scale(0.39)",
    d: "M0 -20 l 9 18 l 20 2 l -15 13 l 5 20 l -18 -10 l -18 11 l 4 -20 l -15 -13 l 20 -3 Z",
  },
  {
    t: "translate(1200 805) rotate(12) scale(0.64)",
    d: "M-18 0 c -6 -14, 10 -24, 22 -16 c 6 -12, 26 -10, 28 4 c 14 2, 14 22, 0 24 c -6 10, -24 10, -30 2 c -14 4, -26 -8, -20 -14 Z",
  },
];

export function Doodles() {
  const svgRef = Cell.source<SVGSVGElement | null>(null);

  // Retend's SVG types have no preserveAspectRatio prop; set it directly.
  onConnected(svgRef, (element) => {
    element.setAttribute("preserveAspectRatio", "xMidYMid slice");
  });

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      viewBox="0 0 1280 832"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <g
        stroke-width="2.5"
        style={{ stroke: "var(--text-primary)", opacity: "0.11" }}
      >
        {For(DOODLES, (doodle) => (
          <path
            transform={doodle.t}
            d={doodle.d}
            stroke-width={doodle.sw}
            vector-effect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}

// Phone doodles from the doop mobile home frame (390x1109 stage).
const MOBILE_DOODLES: DoodlePath[] = [
  {
    t: "translate(65 68) rotate(32) scale(0.67)",
    d: "M0 -12 L 12 10 L -12 10 Z",
  },
  {
    t: "translate(277 59) rotate(25) scale(0.48)",
    d: "M-36 0 c 6 -8, 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0",
  },
  {
    t: "translate(376 336) rotate(-35) scale(0.54)",
    d: "M0 -9 v 18 M -9 0 h 18",
  },
  {
    t: "translate(138 462) rotate(-13) scale(0.59)",
    d: "M-36 0 c 6 -8, 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0 s 12 8, 18 0",
  },
  {
    t: "translate(375 740) rotate(4) scale(0.61)",
    d: "M-20 0 q 5 -10 10 0 t 10 0 t 10 0 t 10 0",
  },
  {
    t: "translate(375 822) rotate(-3) scale(0.63)",
    d: "M-9 0 a 9 9 0 1 1 18 0 a 9 9 0 1 1 -18 0",
  },
  {
    t: "translate(129 1071) rotate(-14) scale(0.34)",
    d: "M-18 0 c -6 -14, 10 -24, 22 -16 c 6 -12, 26 -10, 28 4 c 14 2, 14 22, 0 24 c -6 10, -24 10, -30 2 c -14 4, -26 -8, -20 -14 Z",
  },
];

export function MobileDoodles() {
  const svgRef = Cell.source<SVGSVGElement | null>(null);

  onConnected(svgRef, (element) => {
    element.setAttribute("preserveAspectRatio", "xMidYMid slice");
  });

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      viewBox="0 0 390 1109"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <g
        stroke-width="2.5"
        style={{ stroke: "var(--text-primary)", opacity: "0.11" }}
      >
        {For(MOBILE_DOODLES, (doodle) => (
          <path
            transform={doodle.t}
            d={doodle.d}
            stroke-width={doodle.sw}
            vector-effect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
