import { INK, type FireworksPlan } from "../../fireworks/show";

/** Everything flies off the rim of the London Eye, low over the river. */
export const plan: FireworksPlan = {
  view: { eye: [-235, -150, 72], target: [110, 105, 122] },
  seconds: 62,
  reach: 220,
  isByWater: true,
  pace: [1.8, 1.1, 0.7, 1, 1.4, 0.8, 1.6, 2.8, 3.4],
  sources: [
    {
      from: [332, 302, 71],
      wheel: { radius: 63, facing: [-0.995, 0.102] },
      aim: [-8, 0, 6],
      stray: 9,
      heights: [0, 0],
      sizes: [55, 95],
      shots: { mine: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.violet, INK.gold],
      every: 1.7,
      runs: [3, 9],
    },
    // Barges on the river, right in front of it.
    {
      from: [
        [215, 240, 1],
        [235, 400, 1],
      ],
      around: 25,
      heights: [115, 215],
      sizes: [32, 62],
      shots: { peony: 4, crackle: 3, chrysanthemum: 2, ring: 1, salute: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.violet, INK.green, INK.pink],
      every: 0.8,
      runs: [1, 4],
    },
    {
      from: [225, 320, 1],
      around: 60,
      heights: [170, 230],
      sizes: [50, 68],
      shots: { willow: 1 },
      colours: [INK.gold],
      every: 7,
      runs: [1, 2],
    },
  ],
};
