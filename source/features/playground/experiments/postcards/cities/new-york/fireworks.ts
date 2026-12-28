import type { Place } from "../city";
import { INK, type FireworksPlan } from "../../fireworks/show";

const MAIN: Place[] = [
  [437, 1151, 3],
  [460, 1104, 3],
  [438, 1116, 3],
  [412, 1208, 19],
  [389, 1193, 19],
  [395, 1176, 19],
  [411, 1168, 19],
  [438, 1205, 19],
];

/** The big ones go up from Ellis Island, and everything it has with them. */
export const plan: FireworksPlan = {
  view: { eye: [-195, -305, 42], target: [-25, 15, 112] },
  seconds: 60,
  reach: 900,
  isByWater: true,
  pace: [1.2, 0.9, 1, 1.1, 1.2, 1.1, 1.5, 3, 4],
  sources: [
    // Ellis Island, by the great hall and on the flat roof behind it.
    {
      spots: MAIN,
      stray: 45,
      heights: [270, 560],
      sizes: [115, 215],
      shots: { peony: 4, chrysanthemum: 3, palm: 2, willow: 2, ring: 1 },
      colours: [INK.red, INK.white, INK.blue, INK.gold, INK.green],
      every: 1.2,
      runs: [1, 2],
    },
    // Straight up from the same places.
    {
      spots: MAIN,
      aim: [0, 0, 60],
      stray: 26,
      heights: [0, 0],
      sizes: [140, 220],
      shots: { mine: 1 },
      colours: [INK.gold, INK.silver, INK.red],
      every: 4.5,
      runs: [1, 4],
    },
    // The loud ones, to finish.
    {
      spots: MAIN,
      stray: 60,
      heights: [250, 480],
      sizes: [80, 120],
      shots: { salute: 3, crackle: 1 },
      colours: [INK.white],
      every: 0.9,
      runs: [2, 6],
      during: [0.8, 0.97],
    },
    // Rooftops in Manhattan and Jersey City, on their own time.
    {
      spots: [
        [2568, 2642, 3],
        [2578, 2998, 3],
        [2792, 2138, 3],
        [2618, 2178, 3],
        [2962, 2452, 3],
        [2238, 2302, 3],
        [2348, 2892, 3],
        [2248, 2478, 3],
        [2248, 1792, 3],
        [2352, 2172, 3],
        [2878, 2682, 3],
        [2498, 1892, 3],
        [2678, 2812, 3],
        [2722, 2502, 3],
        [2418, 1662, 3],
        [2762, 2962, 3],
        [242, 3332, 3],
        [218, 3702, 3],
        [68, 3088, 3],
        [428, 3228, 3],
        [-212, 3198, 3],
        [-88, 2912, 3],
      ],
      stray: 60,
      heights: [230, 480],
      sizes: [60, 120],
      shots: { peony: 3, crackle: 2, salute: 2 },
      colours: [INK.red, INK.blue, INK.gold, INK.white, INK.green],
      every: 1.9,
      runs: [1, 3],
    },
  ],
};
