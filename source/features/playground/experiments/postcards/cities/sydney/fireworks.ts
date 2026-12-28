import { INK, type FireworksPlan } from "../../fireworks/show";

/** The bridge is the star: it is shot from end to end, and pours. */
export const plan: FireworksPlan = {
  view: { eye: [470, -150, 40], target: [-150, 190, 104] },
  seconds: 66,
  reach: 260,
  isByWater: true,
  sources: [
    // Along the deck and the arch, straight at the harbour.
    {
      from: [
        [-530, 310, 62],
        [-318, 735, 62],
      ],
      aim: [26, -13, 60],
      stray: 16,
      heights: [0, 0],
      sizes: [75, 130],
      shots: { mine: 1 },
      colours: [INK.pink, INK.violet, INK.gold, INK.aqua],
      every: 1.9,
      runs: [3, 9],
    },
    {
      from: [
        [-480, 415, 128],
        [-370, 630, 128],
      ],
      aim: [20, -10, 0],
      heights: [205, 300],
      sizes: [38, 62],
      shots: { peony: 3, crackle: 2, ring: 1 },
      colours: [INK.pink, INK.blue, INK.gold, INK.violet, INK.red],
      every: 1.5,
      runs: [1, 3],
    },
    // Barges, either side of it.
    {
      from: [
        [-250, 420, 0],
        [120, 420, 0],
      ],
      around: 60,
      heights: [150, 290],
      sizes: [55, 95],
      shots: { chrysanthemum: 3, willow: 2, peony: 3, crackle: 2, palm: 1 },
      colours: [INK.aqua, INK.gold, INK.pink, INK.white, INK.violet],
      every: 1.3,
      runs: [1, 2],
    },
    {
      from: [-900, 560, 0],
      around: 160,
      heights: [160, 300],
      sizes: [55, 90],
      shots: { chrysanthemum: 2, willow: 2, peony: 2 },
      colours: [INK.gold, INK.blue, INK.red],
      every: 3.2,
    },
  ],
  // All along the bridge, a curtain of gold down to the water.
  burners: [
    {
      kind: "fall",
      from: [-530, 310, 56],
      to: [-488, 395, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      kind: "fall",
      from: [-488, 395, 56],
      to: [-445, 480, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      kind: "fall",
      from: [-445, 480, 56],
      to: [-403, 565, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      kind: "fall",
      from: [-403, 565, 56],
      to: [-360, 650, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      kind: "fall",
      from: [-360, 650, 56],
      to: [-318, 735, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
  ],
};
