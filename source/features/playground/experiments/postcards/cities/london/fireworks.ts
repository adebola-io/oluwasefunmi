import type { Place } from "../city";
import { INK, type FireworksPlan } from "../../fireworks/show";

const GARDEN: Place[] = [
  [381, 402, 5],
  [392, 418, 5],
  [439, 430, 5],
  [402, 389, 5],
  [401, 446, 5],
  [434, 400, 5],
  [414, 409, 5],
  [427, 373, 5],
];

/** Everything flies off the rim of the London Eye, low over the river. */
export const plan: FireworksPlan = {
  view: { eye: [-235, -150, 72], target: [110, 105, 122] },
  seconds: 62,
  reach: 220,
  isByWater: true,
  pace: [1.8, 1.1, 0.7, 1, 1.4, 0.8, 1.6, 2.8, 3.4],
  sources: [
    // The rim of the Eye.
    {
      wheel: { hub: [332, 302, 71], radius: 63, facing: [-0.995, 0.102] },
      aim: [-8, 0, 6],
      stray: 9,
      heights: [0, 0],
      sizes: [55, 95],
      shots: { mine: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.violet, INK.gold],
      every: 1.7,
      runs: [3, 9],
    },
    // Jubilee Gardens, right behind it.
    {
      spots: GARDEN,
      heights: [130, 240],
      sizes: [36, 68],
      shots: { peony: 4, crackle: 3, chrysanthemum: 2, ring: 1, salute: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.violet, INK.green, INK.pink],
      every: 0.9,
      runs: [1, 4],
    },
    // The slow gold, from the same grass.
    {
      spots: GARDEN,
      stray: 45,
      heights: [190, 255],
      sizes: [54, 72],
      shots: { willow: 1 },
      colours: [INK.gold],
      every: 7,
      runs: [1, 2],
    },
    // The roofs of the South Bank.
    {
      spots: [
        [416, 116, 47],
        [467, 538, 12],
        [395, 179, 47],
        [538, 500, 12],
        [512, 561, 31],
        [437, 194, 47],
        [499, 513, 12],
        [472, 46, 35],
        [510, 155, 39],
        [423, 152, 47],
      ],
      stray: 20,
      heights: [120, 215],
      sizes: [30, 55],
      shots: { peony: 3, crackle: 2, chrysanthemum: 2 },
      colours: [INK.red, INK.white, INK.blue, INK.pink],
      every: 2.2,
      runs: [1, 3],
    },
  ],
};
