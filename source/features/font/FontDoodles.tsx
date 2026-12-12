import { PageDoodleField } from "@/components/ui/DoodleField";
import {
  NARROW_TILE,
  SHAPES,
  WIDE_TILE,
  type DoodlePath,
} from "@/components/ui/doodles";
import classes from "./FontPage.module.css";

// Hand-placed doodles from the doop font page frame (1280x1188).
const DESKTOP_BOARD: DoodlePath[] = [
  { t: "translate(317 30) rotate(18) scale(0.88)", d: SHAPES.plus },
  { t: "translate(490 55) rotate(16) scale(0.93)", d: SHAPES.circle },
  { t: "translate(1176 38) rotate(4) scale(0.81)", d: SHAPES.squiggle },
  { t: "translate(514 336) rotate(9) scale(0.60)", d: SHAPES.spiral },
  { t: "translate(108 530) rotate(-3) scale(0.44)", d: SHAPES.star },
  { t: "translate(97 607) rotate(21) scale(0.76)", d: SHAPES.plus },
  { t: "translate(326 629) rotate(-32) scale(0.66)", d: SHAPES.oval },
  { t: "translate(497 632) rotate(7) scale(0.64)", d: SHAPES.spiral },
  { t: "translate(240 740) rotate(-34) scale(0.74)", d: SHAPES.dots, sw: "5" },
  { t: "translate(323 729) rotate(7) scale(0.48)", d: SHAPES.star },
  { t: "translate(470 771) rotate(-21) scale(0.56)", d: SHAPES.squiggle },
  { t: "translate(44 913) rotate(34) scale(0.48)", d: SHAPES.cloud },
  { t: "translate(252 903) rotate(8) scale(0.53)", d: SHAPES.spiral },
  { t: "translate(515 921) rotate(-20) scale(0.68)", d: SHAPES.asterisk },
  { t: "translate(72 1072) rotate(-17) scale(0.82)", d: SHAPES.wave },
  { t: "translate(335 1075) rotate(17) scale(0.93)", d: SHAPES.asterisk },
  { t: "translate(188 1154) rotate(8) scale(0.41)", d: SHAPES.cloud },
  { t: "translate(347 1160) rotate(4) scale(0.85)", d: SHAPES.wave },
  { t: "translate(890 1166) rotate(20) scale(0.90)", d: SHAPES.dots, sw: "5" },
  { t: "translate(1087 1174) rotate(5) scale(0.63)", d: SHAPES.circle },
];

// Hand-placed doodles from the doop font page phone frame (390x1882).
const MOBILE_BOARD: DoodlePath[] = [
  { t: "translate(65 68) rotate(32) scale(0.67)", d: SHAPES.triangle },
  { t: "translate(277 59) rotate(25) scale(0.48)", d: SHAPES.wave },
  { t: "translate(343 26) rotate(-8) scale(0.32)", d: SHAPES.cloud },
  { t: "translate(176 336) rotate(-35) scale(0.54)", d: SHAPES.plus },
  { t: "translate(70 547) rotate(-10) scale(0.50)", d: SHAPES.squiggle },
  { t: "translate(269 548) rotate(32) scale(0.56)", d: SHAPES.zigzag },
  { t: "translate(375 722) rotate(-3) scale(0.63)", d: SHAPES.squiggle },
  { t: "translate(379 947) rotate(5) scale(0.46)", d: SHAPES.star },
  { t: "translate(376 1449) rotate(18) scale(0.47)", d: SHAPES.squiggle },
  { t: "translate(34 1874) rotate(0) scale(0.39)", d: SHAPES.spiral },
  { t: "translate(172 1861) rotate(-31) scale(0.56)", d: SHAPES.dots, sw: "5" },
  { t: "translate(377 1838) rotate(18) scale(0.70)", d: SHAPES.asterisk },
];

/** The font page's doodles, edge to edge, scrolling with the page. */
export function FontDoodles() {
  return (
    <>
      <PageDoodleField
        id="font-doodles-wide"
        class={classes.doodlesWide}
        board={DESKTOP_BOARD}
        boardWidth={1280}
        boardHeight={1188}
        tile={WIDE_TILE}
      />
      <PageDoodleField
        id="font-doodles-narrow"
        class={classes.doodlesNarrow}
        board={MOBILE_BOARD}
        boardWidth={390}
        boardHeight={1882}
        tile={NARROW_TILE}
      />
    </>
  );
}
