import { INK, type FireworksPlan } from "../../fireworks/show";

/** One barge in the harbor, and everything it has goes up from there. */
export const plan: FireworksPlan = {
  view: { eye: [-215, -290, 42], target: [18, 8, 112] },
  seconds: 60,
  reach: 230,
  isByWater: true,
  pace: [1.2, 0.9, 1, 1.1, 1.2, 1.1, 1.5, 3, 4],
  sources: [
    {
      from: [150, 290, 1],
      around: 14,
      heights: [130, 285],
      sizes: [55, 105],
      shots: { peony: 4, chrysanthemum: 3, palm: 2, willow: 2, ring: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.gold, INK.green],
      every: 1.25,
      runs: [1, 2],
    },
    {
      from: [150, 290, 1],
      around: 14,
      aim: [0, 0, 60],
      stray: 26,
      heights: [0, 0],
      sizes: [70, 110],
      shots: { mine: 1 },
      colours: [INK.gold, INK.silver, INK.red],
      every: 4.5,
      runs: [1, 4],
    },
    // The loud ones, to finish.
    {
      from: [150, 290, 1],
      around: 20,
      heights: [140, 260],
      sizes: [40, 60],
      shots: { salute: 3, crackle: 1 },
      colours: [INK.white],
      every: 0.9,
      runs: [2, 6],
      during: [0.8, 0.97],
    },
  ],
};
