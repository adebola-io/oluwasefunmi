import type { City } from "../city";
import drawing from "../../../../data/images/cities/cape-town.webp";

const code = () => import("./scene");

export const capeTown: City = {
  drawing,
  code,
  first: ["/cities/cape-town/meta.json", "/cities/cape-town/first/scene.pack"],
  hasNight: true,
  timeZone: "Africa/Johannesburg",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-400, -525, 355], target: [25, 30, 10], angle: 44 },
  reach: [14, 2200],
  lowest: () => 3,
  far: 60000,
  credits: [
    "Buildings, heights, trees, lamps and aerial photo (January 2026): City of Cape Town.",
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Distant land: Copernicus DEM, DLR and Airbus, provided by ESA.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createCapeTown } = await code();
    return createCapeTown(renderer, {
      base: "/cities/cape-town/",
      signal,
      onProgress,
    });
  },
};
