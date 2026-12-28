import { INK, type FireworksPlan } from "../../fireworks/show";

/** A bright, quick show from the Waterfront, behind the stadium. */
export const plan: FireworksPlan = {
  view: { eye: [-440, 150, 105], target: [25, 25, 104] },
  seconds: 58,
  reach: 260,
  isByWater: true,
  sources: [
    {
      from: [400, -70, 4],
      around: 70,
      heights: [130, 275],
      sizes: [55, 100],
      shots: { peony: 4, ring: 2, crackle: 3, chrysanthemum: 2, palm: 2 },
      colours: [INK.yellow, INK.green, INK.red, INK.blue, INK.pink, INK.white],
      every: 0.8,
      runs: [1, 3],
    },
    // Flares and rockets along the promenade.
    {
      from: [
        [150, 620, 4],
        [900, 260, 4],
      ],
      around: 60,
      stray: 30,
      heights: [60, 130],
      sizes: [20, 42],
      shots: { peony: 2, salute: 2, crackle: 2 },
      colours: [INK.red, INK.green, INK.gold, INK.aqua],
      every: 1.5,
      runs: [1, 4],
    },
  ],
};
