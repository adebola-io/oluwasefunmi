import type { City } from "../city";
import drawing from "../../../../data/images/cities/taj-mahal.webp";

export const tajMahal: City = {
  drawing,
  hasNight: true,
  opening: { eye: [-114, -266, 143], target: [0, -18, 29], angle: 44 },
  reach: [8, 1200],
  credits: [
    "Map and buildings: © OpenStreetMap contributors, Overture Maps (ODbL).",
    "Building heights: Google Open Buildings 2.5D (CC BY 4.0). Tree heights: Meta and WRI (CC BY 4.0).",
    "Wider region: Copernicus DEM and Copernicus Sentinel-2 data.",
    "Surfaces, sky and plants, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createTaj } = await import("./scene");
    return createTaj(renderer, {
      base: "/cities/taj-mahal/",
      signal,
      onProgress,
    });
  },
};
