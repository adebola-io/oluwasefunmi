import type { City } from "../city";
import drawing from "../../../../data/images/cities/new-york.webp";

export const newYork: City = {
  drawing,
  hasNight: true,
  opening: { eye: [105, -225, 142], target: [0, 0, 42], angle: 44 },
  reach: [9, 2600],
  // Clear of the fort's walls, and at head height on Liberty Island.
  lowest(east, north) {
    if (Math.hypot(east, north) < 46) return 14.6;
    const onIsland = Math.hypot((east + 62) / 175, (north - 52) / 130) < 1;
    return onIsland ? 6.4 : 2.6;
  },
  credits: [
    "Statue: body scan by Jerry Fisher (CC BY 4.0) and head by Rudy27 (CC BY 4.0, made with AI), both adapted.",
    "Buildings: City of New York. Lidar and aerial photos: USGS, USDA, New York State.",
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Sky, copper and stone surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createLiberty } = await import("./scene");
    return createLiberty(renderer, {
      base: "/cities/new-york/",
      signal,
      onProgress,
    });
  },
};
