import type { City } from "../city";
import drawing from "../../../../data/images/cities/london.webp";

export const london: City = {
  drawing,
  hasNight: true,
  opening: { eye: [255, 190, 235], target: [-30, -70, 34], angle: 45 },
  reach: [12, 1500],
  lowest: () => 3.2,
  credits: [
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Heights: Environment Agency lidar, Open Government Licence v3.0.",
    "Surfaces, sky and trees, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createWestminster } = await import("./scene");
    return createWestminster(renderer, {
      base: "/cities/london/",
      signal,
      onProgress,
    });
  },
};
