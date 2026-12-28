import { INK, type FireworksPlan } from "../../fireworks/show";

/** Never near the tomb: the town and the far bank, small and scattered. */
export const plan: FireworksPlan = {
  view: { eye: [-24, -345, 34], target: [0, 0, 74] },
  seconds: 60,
  reach: 260,
  isByWater: true,
  pace: [1.2, 0.8, 0.8, 1, 1, 0.8, 1.2, 1.7, 2.2],
  sources: [
    {
      from: [
        [-370, 620, 6],
        [380, 690, 6],
      ],
      around: 90,
      stray: 40,
      heights: [130, 270],
      sizes: [48, 92],
      shots: { chrysanthemum: 3, willow: 3, peony: 3, crackle: 1 },
      colours: [INK.amber, INK.gold, INK.pink, INK.green, INK.white],
      every: 0.85,
    },
    {
      from: [
        [-1000, 500, 10],
        [1000, 560, 10],
      ],
      around: 320,
      stray: 30,
      heights: [60, 150],
      sizes: [20, 42],
      shots: { crackle: 3, salute: 2, peony: 3, palm: 2 },
      colours: [INK.gold, INK.red, INK.green, INK.violet],
      every: 0.55,
      runs: [1, 4],
    },
  ],
};
