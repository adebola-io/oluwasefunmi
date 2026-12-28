import type { Place } from "../city";
import { INK, type FireworksPlan } from "../../fireworks/show";

const MAIN: Place[] = [
  [-595, -441, -3],
  [-632, -480, 8],
  [-574, -406, -3],
  [-557, -428, -3],
  [-632, -433, -2],
  [-542, -481, -3],
  [-542, -456, -3],
];

/** Golden fans over the Circus Maximus, and the rooftops joining in. */
export const plan: FireworksPlan = {
  view: { eye: [265, 215, 72], target: [0, 0, 92] },
  seconds: 62,
  reach: 340,
  isByWater: false,
  sources: [
    // The Circus Maximus.
    {
      spots: MAIN,
      stray: 32,
      heights: [190, 370],
      sizes: [62, 115],
      shots: { palm: 3, peony: 3, chrysanthemum: 2, crackle: 2, willow: 1 },
      colours: [INK.red, INK.white, INK.green, INK.gold],
      every: 1.1,
      runs: [1, 2],
    },
    // Its golden fans.
    {
      spots: MAIN,
      aim: [0, 0, 46],
      stray: 48,
      heights: [0, 0],
      sizes: [130, 200],
      shots: { mine: 1 },
      colours: [INK.gold, INK.amber, INK.white],
      every: 6,
      runs: [4, 9],
    },
    // People's own roofs and terraces.
    {
      spots: [
        [-1027, -777, 21],
        [-603, -768, 9],
        [-984, -608, 23],
        [-734, -825, 15],
        [-781, -715, 19],
        [-835, -923, 17],
        [-906, -654, 22],
        [-288, -801, 24],
        [-555, -1027, 10],
        [-328, -979, 22],
        [-1037, -542, 23],
        [-862, -566, 22],
        [-949, -729, 21],
        [-608, -648, 12],
        [-878, -776, 21],
        [-461, -944, 22],
        [-710, 7, 10],
        [-830, -260, 13],
        [-734, -918, 9],
        [-1080, -707, 22],
        [-630, -131, 10],
        [-699, -712, 21],
        [-861, -156, 13],
        [-339, -891, 39],
        [-592, 351, 42],
        [-416, -868, 39],
      ],
      stray: 26,
      heights: [85, 190],
      sizes: [24, 56],
      shots: { salute: 4, peony: 3, crackle: 3 },
      colours: [INK.red, INK.gold, INK.green, INK.white, INK.blue],
      every: 0.7,
      runs: [1, 4],
    },
  ],
};
