import { INK, type FireworksPlan } from "../../fireworks/show";

/** The tower itself goes off, level by level, in white and gold. */
export const plan: FireworksPlan = {
  view: { eye: [-560, -640, 150], target: [0, 0, 200] },
  seconds: 62,
  reach: 260,
  isByWater: false,
  sources: [
    // The first floor of the tower.
    {
      spots: [[1, -12, 62]],
      around: 30,
      aim: [0, 0, 26],
      stray: 60,
      heights: [0, 0],
      sizes: [80, 135],
      shots: { mine: 1 },
      colours: [INK.white, INK.gold, INK.silver, INK.blue],
      every: 5.5,
      runs: [3, 8],
    },
    // The second.
    {
      spots: [[1, -12, 120]],
      around: 16,
      aim: [0, 0, 26],
      stray: 60,
      heights: [0, 0],
      sizes: [80, 135],
      shots: { mine: 1 },
      colours: [INK.white, INK.gold, INK.silver, INK.blue],
      every: 5.5,
      runs: [3, 8],
    },
    // The very top.
    {
      spots: [[1, -12, 280]],
      around: 5,
      aim: [0, 0, 26],
      stray: 60,
      heights: [0, 0],
      sizes: [80, 135],
      shots: { mine: 1 },
      colours: [INK.white, INK.gold, INK.silver, INK.blue],
      every: 5.5,
      runs: [3, 8],
    },
    // The museum's gardens and the roofs behind the tower.
    {
      spots: [
        [63, 216, 7],
        [309, 231, 5],
        [141, 246, 31],
        [351, 255, 6],
        [231, 272, 31],
        [219, 183, 32],
        [117, 161, 29],
        [175, 9, 8],
        [308, 295, 31],
        [263, 223, 6],
        [73, 255, 7],
        [356, 194, 6],
        [284, 161, 6],
        [115, 60, 8],
      ],
      heights: [230, 420],
      sizes: [50, 95],
      shots: { chrysanthemum: 4, peony: 2, crackle: 2, willow: 2 },
      colours: [INK.white, INK.gold, INK.blue, INK.red, INK.pink],
      every: 1.3,
      runs: [1, 3],
    },
    // The Trocadero, across the river.
    {
      spots: [
        [-341, 391, 20],
        [-394, 392, 21],
        [-307, 414, 21],
        [-277, 327, 15],
        [-270, 375, 18],
      ],
      heights: [220, 380],
      sizes: [50, 90],
      shots: { chrysanthemum: 3, peony: 3, willow: 1 },
      colours: [INK.gold, INK.white, INK.violet],
      every: 5,
      runs: [1, 2],
    },
  ],
};
