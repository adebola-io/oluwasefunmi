import type { City } from "../city";
import drawing from "../../../../data/images/cities/rome.webp";

export const rome: City = {
  drawing,
  hasNight: true,
  opening: { eye: [-320, -190, 300], target: [-22, -14, -4], angle: 45 },
  reach: [6, 1300],
  credits: [
    "Map and heights: Regione Lazio, topographic database 2020 (CC BY 4.0).",
    "Streets and places: © OpenStreetMap contributors, Overture Maps.",
    "Tree positions and roof colours: an aerial photo on OpenAerialMap (CC BY 4.0).",
    "Wall, ground and carving surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createRome } = await import("./scene");
    return createRome(renderer, {
      base: "/cities/rome/",
      signal,
      onProgress,
    });
  },
};
