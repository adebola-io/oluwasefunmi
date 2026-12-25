import type { City } from "../city";
import drawing from "../../../../data/images/cities/sydney.webp";

export const sydney: City = {
  drawing,
  hasNight: true,
  opening: { eye: [285, -228, 150], target: [-60, 48, 38], angle: 46 },
  reach: [12, 1500],
  credits: [
    "Map and buildings: © OpenStreetMap contributors, Overture Maps (ODbL).",
    "Terrain and ground cover: © State of New South Wales (Spatial Services), CC BY 4.0, adapted.",
    "Contours, trees and lamps: City of Sydney.",
    "Surfaces, trees and sky, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createSydney } = await import("./scene");
    return createSydney(renderer, {
      base: "/cities/sydney/",
      signal,
      onProgress,
    });
  },
};
