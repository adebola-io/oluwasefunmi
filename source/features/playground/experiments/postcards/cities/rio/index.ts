import type { City } from "../city";
import drawing from "../../../../data/images/cities/rio.webp";

export const rio: City = {
  drawing,
  hasNight: true,
  opening: { eye: [55, 88, 770], target: [-3, -12, 711], angle: 46 },
  reach: [6, 1500],
  far: 90000,
  credits: [
    "Statue by Paul Landowski. Model adapted from McKinneyPublicLibrary on Sketchfab (CC BY 4.0).",
    "Terrain, buildings and aerial photos: Prefeitura do Rio de Janeiro, Instituto Pereira Passos (CC BY 4.0).",
    "Map: © OpenStreetMap contributors. Wider region: Copernicus Sentinel data 2025, Copernicus DEM.",
    "Stone surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createRio } = await import("./scene");
    return createRio(renderer, {
      base: "/cities/rio/",
      signal,
      onProgress,
    });
  },
};
