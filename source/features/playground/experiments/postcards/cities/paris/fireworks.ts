import { INK, type FireworksPlan } from "../../fireworks/show";

/** The tower itself goes off, level by level, in white and gold. */
export const plan: FireworksPlan = {
  view: { eye: [-560, -640, 150], target: [0, 0, 200] },
  seconds: 62,
  reach: 260,
  isByWater: false,
  sources: [
    ...([62, 120, 280] as const).map((level, i) => ({
      from: [1.4, -12, level] as [number, number, number],
      around: [30, 16, 5][i],
      aim: [0, 0, 26] as [number, number, number],
      stray: 60,
      heights: [0, 0] as [number, number],
      sizes: [80, 135] as [number, number],
      shots: { mine: 1 },
      colours: [INK.white, INK.gold, INK.silver, INK.blue],
      every: 5.5,
      runs: [3, 8] as [number, number],
    })),
    // From the gardens behind it, over the top.
    {
      from: [200, 220, 30],
      around: 190,
      heights: [230, 420],
      sizes: [50, 95],
      shots: { chrysanthemum: 4, peony: 2, crackle: 2, willow: 2 },
      colours: [INK.white, INK.gold, INK.blue, INK.red, INK.pink],
      every: 1.15,
      runs: [1, 3],
    },
  ],
};
