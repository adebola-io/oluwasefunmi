import { INK, type FireworksPlan } from "../../fireworks/show";

/** Nobody waits for a show: the whole city lets off its own, all at once. */
export const plan: FireworksPlan = {
  view: { eye: [-420, -230, 55], target: [0, 30, 100] },
  seconds: 64,
  reach: 210,
  isByWater: true,
  pace: [2.6, 1.8, 1.4, 1.3, 1.5, 1.3, 1.6, 2, 2.4],
  sources: [
    // Compounds and rooftops, near and far, whatever they could buy.
    {
      from: [
        [330, 760, 8],
        [900, -120, 8],
      ],
      around: 330,
      stray: 34,
      heights: [55, 150],
      sizes: [18, 44],
      shots: { salute: 4, peony: 4, crackle: 4, palm: 1 },
      colours: [INK.red, INK.green, INK.gold, INK.white, INK.violet, INK.blue],
      every: 0.34,
      runs: [1, 5],
    },
    // One proper display, out on the lagoon.
    {
      from: [170, 250, 0],
      around: 40,
      heights: [125, 225],
      sizes: [42, 72],
      shots: { chrysanthemum: 3, peony: 3, willow: 2, crackle: 2 },
      colours: [INK.green, INK.white, INK.gold, INK.red],
      every: 1.7,
      runs: [1, 2],
    },
  ],
};
