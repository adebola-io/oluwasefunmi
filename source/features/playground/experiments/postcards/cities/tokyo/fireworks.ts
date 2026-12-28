import type { Place } from "../city";
import { INK, type FireworksPlan } from "../../fireworks/show";

const MAIN: Place[] = [
  [636, -228, 1],
  [652, -214, 1],
  [628, -246, 1],
  [646, -240, 1],
  [662, -226, 1],
];

/** One big round shell at a time from the riverside, with a silence after each. */
export const plan: FireworksPlan = {
  view: { eye: [-235, 62, 44], target: [0, -34, 74] },
  seconds: 66,
  reach: 320,
  isByWater: false,
  pace: [2, 1, 0.9, 0.9, 1, 1, 1.2, 1.9, 2.4],
  sources: [
    // The park on the far bank of the Sumida.
    {
      spots: MAIN,
      stray: 34,
      heights: [200, 320],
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
      heights: [95, 180],
      sizes: [28, 50],
      shots: { crackle: 2, peony: 2, palm: 1 },
      colours: [INK.gold, INK.pink, INK.aqua],
      every: 7,
      runs: [4, 9],
    },
  ],
};
