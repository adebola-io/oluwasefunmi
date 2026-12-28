import { INK, type FireworksPlan } from "../../fireworks/show";

/** The bridge is the star: it is shot from end to end, and pours. */
export const plan: FireworksPlan = {
  view: { eye: [470, -150, 40], target: [-150, 190, 104] },
  seconds: 66,
  reach: 320,
  isByWater: true,
  sources: [
    // Along the deck, straight at the harbour.
    {
      along: [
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
    // Off the top of the arch.
    {
      along: [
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
    // Dawes Point, under its near end.
    {
      spots: [
        [-469, 184, 22],
        [-447, 183, 26],
        [-482, 244, 18],
        [-458, 170, 26],
        [-609, 258, 17],
        [-458, 212, 19],
      ],
      stray: 30,
      heights: [170, 300],
      sizes: [55, 95],
      shots: { chrysanthemum: 3, willow: 2, peony: 3, crackle: 2, palm: 1 },
      colours: [INK.aqua, INK.gold, INK.pink, INK.white, INK.violet],
      every: 2.4,
      runs: [1, 2],
    },
    // Milsons Point, under the far one.
    {
      spots: [
        [-418, 872, 15],
        [-382, 897, 24],
        [-440, 883, 14],
        [-370, 811, 19],
        [-309, 903, 31],
        [-339, 858, 27],
      ],
      stray: 30,
      heights: [180, 320],
      sizes: [60, 105],
      shots: { chrysanthemum: 3, willow: 2, peony: 3, crackle: 2 },
      colours: [INK.aqua, INK.gold, INK.pink, INK.white, INK.violet],
      every: 2.6,
      runs: [1, 2],
    },
    // Blues Point, across the water behind the bridge.
    {
      spots: [
        [-1079, 940, 29],
        [-1012, 908, 13],
        [-1083, 809, 20],
        [-1148, 904, 22],
        [-1065, 874, 10],
        [-1050, 1005, 34],
        [-964, 904, 14],
      ],
      stray: 50,
      heights: [230, 430],
      sizes: [95, 160],
      shots: { chrysanthemum: 2, willow: 2, peony: 2 },
      colours: [INK.gold, INK.blue, INK.red, INK.aqua],
      every: 2.6,
      runs: [1, 2],
    },
    // Roofs in The Rocks and Kirribilli.
    {
      spots: [
        [-480, -148, 11],
        [-940, 96, 16],
        [-4, 822, 46],
        [320, 788, 33],
        [-654, 22, 53],
        [256, 824, 34],
        [140, 760, 43],
        [-575, -174, 27],
        [-570, 64, 27],
        [-726, -93, 49],
        [-485, -98, 11],
        [-885, 246, 17],
        [-766, 201, 17],
        [48, 868, 69],
        [148, 667, 31],
        [-721, -22, 51],
        [-593, -122, 39],
        [-602, 10, 34],
      ],
      stray: 20,
      heights: [90, 180],
      sizes: [22, 44],
      shots: { salute: 2, crackle: 2, peony: 2 },
      colours: [INK.gold, INK.white, INK.pink, INK.aqua],
      every: 2.6,
      runs: [1, 3],
    },
  ],
  // All along the bridge, a curtain of gold down to the water.
  falls: [
    {
      from: [-530, 310, 56],
      to: [-488, 395, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      from: [-488, 395, 56],
      to: [-445, 480, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      from: [-445, 480, 56],
      to: [-403, 565, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      from: [-403, 565, 56],
      to: [-360, 650, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
    {
      from: [-360, 650, 56],
      to: [-318, 735, 56],
      drop: 52,
      during: [0.4, 0.62],
    },
  ],
};
