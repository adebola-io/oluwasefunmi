import type { City } from "../city";
import drawing from "../../../../data/images/cities/cape-town.webp";

export const capeTown: City = {
  drawing,
  hasNight: true,
  opening: { eye: [-400, -525, 355], target: [25, 30, 10], angle: 44 },
  reach: [14, 2200],
  lowest: () => 3,
  far: 60000,
  credits: [
    "Buildings, heights, trees, lamps and aerial photo (January 2026): City of Cape Town.",
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Distant land: Copernicus DEM, DLR and Airbus, provided by ESA.",
    "Wall and ground surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createCapeTown } = await import("./scene");
    return createCapeTown(renderer, {
      base: "/cities/cape-town/",
      signal,
      onProgress,
    });
  },
};
