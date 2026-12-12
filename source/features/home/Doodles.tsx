import {
  PageDoodleField,
  WindowDoodleField,
} from "@/components/ui/DoodleField";
import {
  NARROW_TILE,
  SHAPES,
  WIDE_TILE,
  type DoodlePath,
} from "@/components/ui/doodles";
import classes from "./HomePage.module.css";

// Hand-placed doodles from the doop desktop home frame (1280x832).
const DESKTOP_BOARD: DoodlePath[] = [
  { t: "translate(75 106) rotate(-11) scale(0.51)", d: SHAPES.star },
  { t: "translate(361 95) rotate(-17) scale(0.51)", d: SHAPES.loops },
  { t: "translate(646 32) rotate(-15) scale(0.66)", d: SHAPES.star },
  { t: "translate(798 33) rotate(-5) scale(0.44)", d: SHAPES.spiral },
  { t: "translate(933 55) rotate(31) scale(0.89)", d: SHAPES.sparkle },
  { t: "translate(35 189) rotate(1) scale(0.64)", d: SHAPES.triangle },
  { t: "translate(317 177) rotate(-33) scale(0.49)", d: SHAPES.cloud },
  { t: "translate(448 186) rotate(15) scale(0.52)", d: SHAPES.spiral },
  { t: "translate(636 185) rotate(-24) scale(0.66)", d: SHAPES.circle },
  { t: "translate(1189 225) rotate(-11) scale(0.51)", d: SHAPES.oval },
  { t: "translate(63 664) rotate(-13) scale(0.67)", d: SHAPES.zigzag },
  { t: "translate(250 599) rotate(-26) scale(0.54)", d: SHAPES.star },
  { t: "translate(385 605) rotate(17) scale(0.40)", d: SHAPES.spiral },
  { t: "translate(453 603) rotate(-19) scale(0.76)", d: SHAPES.plus },
  { t: "translate(896 650) rotate(-18) scale(0.78)", d: SHAPES.dots, sw: "5" },
  { t: "translate(39 734) rotate(-30) scale(0.54)", d: SHAPES.star },
  { t: "translate(230 787) rotate(8) scale(0.94)", d: SHAPES.triangle },
  { t: "translate(366 804) rotate(-32) scale(0.93)", d: SHAPES.plus },
  { t: "translate(496 780) rotate(-34) scale(0.49)", d: SHAPES.star },
  { t: "translate(595 782) rotate(7) scale(0.63)", d: SHAPES.cloud },
  { t: "translate(790 777) rotate(34) scale(0.74)", d: SHAPES.zigzag },
  { t: "translate(1011 779) rotate(-21) scale(0.39)", d: SHAPES.star },
  { t: "translate(1200 805) rotate(12) scale(0.64)", d: SHAPES.cloud },
];

// Hand-placed doodles from the doop phone home frame (390x1109).
const MOBILE_BOARD: DoodlePath[] = [
  { t: "translate(65 68) rotate(32) scale(0.67)", d: SHAPES.triangle },
  { t: "translate(277 59) rotate(25) scale(0.48)", d: SHAPES.wave },
  { t: "translate(376 336) rotate(-35) scale(0.54)", d: SHAPES.plus },
  { t: "translate(138 462) rotate(-13) scale(0.59)", d: SHAPES.wave },
  { t: "translate(375 740) rotate(4) scale(0.61)", d: SHAPES.squiggle },
  { t: "translate(375 822) rotate(-3) scale(0.63)", d: SHAPES.circle },
  { t: "translate(129 1071) rotate(-14) scale(0.34)", d: SHAPES.cloud },
];

/**
 * The split layout's doodles stay fixed to the window, so they hold still
 * beside the sticky hero while the cards scroll; the stacked layout's
 * scroll with the page.
 */
export function HomeDoodles() {
  return (
    <div class={classes.doodles}>
      <WindowDoodleField
        id="home-doodles-wide"
        class={classes.doodlesWide}
        board={DESKTOP_BOARD}
        boardWidth={1280}
        boardHeight={832}
        tile={WIDE_TILE}
      />
      <PageDoodleField
        id="home-doodles-narrow"
        class={classes.doodlesTall}
        board={MOBILE_BOARD}
        boardWidth={390}
        boardHeight={1109}
        tile={NARROW_TILE}
      />
    </div>
  );
}
