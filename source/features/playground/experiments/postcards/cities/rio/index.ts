import type { City } from "../city";
import drawing from "../../../../data/images/cities/rio.webp";

const code = () => import("./scene");

export const rio: City = {
  drawing,
  code,
  first: ["/cities/rio/meta.json", "/cities/rio/first/scene.pack"],
  hasNight: true,
  timeZone: "America/Sao_Paulo",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [55, 88, 770], target: [-3, -12, 711], angle: 46 },
  reach: [6, 1500],
  far: 90000,
  credits: [
    "Statue by Paul Landowski. Model adapted from McKinneyPublicLibrary on Sketchfab (CC BY 4.0).",
    "Terrain, buildings and aerial photos: Prefeitura do Rio de Janeiro, Instituto Pereira Passos (CC BY 4.0).",
    "Map: © OpenStreetMap contributors. Wider region: Copernicus Sentinel data 2025, Copernicus DEM.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createRio } = await code();
    return createRio(renderer, {
      base: "/cities/rio/",
      signal,
      onProgress,
    });
  },
};
