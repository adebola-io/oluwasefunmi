import { INK, type FireworksPlan } from "../../fireworks/show";

/** A bright, quick show from Green Point, behind the stadium. */
export const plan: FireworksPlan = {
  view: { eye: [-440, 150, 105], target: [25, 25, 104] },
  seconds: 58,
  reach: 260,
  isByWater: true,
  sources: [
    // The park beside the stadium.
    {
      spots: [
        [453, -54, 14],
        [384, -94, 15],
        [408, -39, 14],
        [434, -105, 15],
        [440, 7, 13],
        [354, -79, 15],
        [475, -66, 14],
        [349, 9, 14],
        [432, -154, 21],
        [397, 10, 13],
      ],
      heights: [130, 275],
      sizes: [55, 100],
      shots: { peony: 4, ring: 2, crackle: 3, chrysanthemum: 2, palm: 2 },
      colours: [INK.yellow, INK.green, INK.red, INK.blue, INK.pink, INK.white],
      every: 0.8,
      runs: [1, 3],
    },
    // Rockets along the promenade and the Waterfront.
    {
      spots: [
        [638, 126, 11],
        [576, 106, 10],
        [886, 178, 7],
        [246, 274, 4],
        [0, 446, 17],
        [339, 284, 5],
        [576, 169, 9],
        [776, 82, 7],
        [45, 486, 4],
        [181, 343, 19],
        [478, 212, 4],
        [123, 425, 19],
        [821, 158, 7],
        [38, 382, 7],
        [110, 497, 4],
        [749, 140, 5],
      ],
      stray: 30,
      heights: [70, 150],
      sizes: [22, 46],
      shots: { peony: 2, salute: 2, crackle: 2 },
      colours: [INK.red, INK.green, INK.gold, INK.aqua],
      every: 1.2,
      runs: [1, 4],
    },
  ],
};
