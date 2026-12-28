import { INK, type FireworksPlan } from "../../fireworks/show";

/** Golden fans over the Circus Maximus, and the rooftops joining in. */
export const plan: FireworksPlan = {
  view: { eye: [265, 215, 72], target: [0, 0, 92] },
  seconds: 62,
  reach: 220,
  isByWater: false,
  sources: [
    {
      from: [-330, -262, 10],
      around: 35,
      heights: [130, 250],
      sizes: [45, 82],
      shots: { palm: 3, peony: 3, chrysanthemum: 2, crackle: 2, willow: 1 },
      colours: [INK.red, INK.white, INK.green, INK.gold],
      every: 1.15,
      runs: [1, 2],
    },
    {
      from: [-330, -262, 12],
      around: 25,
      aim: [0, 0, 46],
      stray: 48,
      heights: [0, 0],
      sizes: [90, 140],
      shots: { mine: 1 },
      colours: [INK.gold, INK.amber, INK.white],
      every: 6,
      runs: [4, 9],
    },
    {
      from: [
        [-900, 100, 25],
        [-250, -900, 25],
      ],
      around: 420,
      stray: 26,
      heights: [70, 150],
      sizes: [18, 42],
      shots: { salute: 4, peony: 3, crackle: 3 },
      colours: [INK.red, INK.gold, INK.green, INK.white, INK.blue],
      every: 0.7,
      runs: [1, 4],
    },
  ],
};
