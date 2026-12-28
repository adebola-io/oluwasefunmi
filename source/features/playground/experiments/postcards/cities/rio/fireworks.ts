import { INK, type FireworksPlan } from "../../fireworks/show";

/** A long line of barges off Copacabana, and every hill has some of its own. */
export const plan: FireworksPlan = {
  view: { eye: [-64, 46, 741], target: [1, -4, 722] },
  seconds: 72,
  reach: 420,
  isByWater: true,
  pace: [2, 1.4, 1.1, 1.3, 1.4, 1.2, 1.6, 2.2, 2.8],
  sources: [
    {
      from: [
        [4300, -1900, 0],
        [2750, -3950, 0],
      ],
      around: 120,
      heights: [320, 640],
      sizes: [170, 300],
      shots: { chrysanthemum: 3, willow: 3, palm: 2, peony: 3, crackle: 1 },
      colours: [INK.white, INK.gold, INK.green, INK.yellow, INK.red, INK.blue],
      every: 0.55,
      runs: [1, 4],
    },
    // Botafogo, Humaita, the lagoon and the hills, from people's own roofs.
    {
      from: [1500, -950, 90],
      around: 1100,
      heights: [230, 420],
      sizes: [45, 95],
      shots: { peony: 3, salute: 3, crackle: 2, palm: 1 },
      colours: [INK.red, INK.green, INK.gold, INK.white, INK.blue],
      every: 0.6,
      runs: [1, 3],
    },
  ],
};
