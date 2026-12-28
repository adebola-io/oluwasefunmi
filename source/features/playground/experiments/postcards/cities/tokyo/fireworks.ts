import type { Place } from "../city";
import { INK, type FireworksPlan } from "../../fireworks/show";

const MAIN: Place[] = [
  [636, -228, 1],
  [652, -214, 1],
  [628, -246, 1],
  [646, -240, 1],
  [662, -226, 1],
];

/** One big round shell at a time from the riverside, and small ones close by. */
export const plan: FireworksPlan = {
  seconds: 66,
  reach: 200,
  isByWater: false,
  pace: [2, 1, 0.9, 0.9, 1, 1, 1.2, 1.9, 2.4],
  sources: [
    // Small ones from the streets and roofs round the temple.
    {
      spots: [
        [-6, 58, 1],
        [-35, -70, 1],
        [115, -84, 1],
        [-30, -34, 1],
        [-101, 54, 1],
        [34, 15, 1],
        [43, -94, 1],
        [32, -70, 1],
        [110, 82, 1],
        [41, -143, 1],
        [62, -61, 1],
        [114, -47, 1],
        [-33, 32, 1],
        [106, 24, 1],
        [181, -30, 39],
        [-113, -240, 28],
        [209, -141, 20],
        [123, 290, 25],
        [-61, 214, 35],
        [199, -50, 39],
        [226, -144, 20],
        [170, -44, 39],
        [187, -45, 39],
        [192, -37, 39],
        [178, -38, 39],
        [-118, -189, 17],
        [201, -38, 39],
        [-114, -198, 17],
        [181, -30, 39],
        [187, -45, 39],
        [180, -35, 39],
        [192, -37, 39],
      ],
      stray: 14,
      heights: [30, 130],
      sizes: [11, 34],
      shots: { chrysanthemum: 3, peony: 3, crackle: 2, willow: 1 },
      colours: [
        INK.gold,
        INK.red,
        INK.aqua,
        INK.violet,
        INK.white,
        INK.green,
        INK.pink,
      ],
      every: 1.5,
      runs: [1, 3],
    },
    // The park on the far bank of the Sumida.
    {
      spots: MAIN,
      stray: 34,
      heights: [120, 320],
      sizes: [92, 145],
      shots: { chrysanthemum: 5, peony: 3, willow: 2 },
      colours: [INK.gold, INK.red, INK.aqua, INK.violet, INK.white, INK.green],
      every: 2.7,
    },
    // Small ones in quick runs underneath, now and then.
    {
      spots: MAIN,
      around: 18,
      stray: 50,
      heights: [60, 180],
      sizes: [28, 50],
      shots: { crackle: 2, peony: 2, palm: 1 },
      colours: [INK.gold, INK.pink, INK.aqua],
      every: 7,
      runs: [4, 9],
    },
  ],
};
