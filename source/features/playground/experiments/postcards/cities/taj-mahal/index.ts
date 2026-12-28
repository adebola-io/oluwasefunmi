import type { City } from "../city";
import drawing from "../../../../data/images/cities/taj-mahal.webp";

const code = () => import("./scene");

export const tajMahal: City = {
  drawing,
  code,
  first: ["/cities/taj-mahal/meta.json", "/cities/taj-mahal/first/scene.pack"],
  hasNight: true,
  timeZone: "Asia/Kolkata",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-114, -266, 143], target: [0, -18, 29], angle: 44 },
  reach: [8, 1200],
  credits: [
    "Map and buildings: © OpenStreetMap contributors, Overture Maps (ODbL).",
    "Building heights: Google Open Buildings 2.5D (CC BY 4.0). Tree heights: Meta and WRI (CC BY 4.0).",
    "Wider region: Copernicus DEM and Copernicus Sentinel-2 data.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createTaj } = await code();
    return createTaj(renderer, {
      base: "/cities/taj-mahal/",
      signal,
      onProgress,
    });
  },
};
