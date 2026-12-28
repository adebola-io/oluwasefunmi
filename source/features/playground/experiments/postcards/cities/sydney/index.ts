import type { City } from "../city";
import drawing from "../../../../data/images/cities/sydney.webp";

const code = () => import("./scene");

export const sydney: City = {
  drawing,
  code,
  first: ["/cities/sydney/meta.json", "/cities/sydney/first/scene.pack"],
  hasNight: true,
  timeZone: "Australia/Sydney",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [285, -228, 150], target: [-60, 48, 38], angle: 46 },
  reach: [12, 1500],
  credits: [
    "Map and buildings: © OpenStreetMap contributors, Overture Maps (ODbL).",
    "Terrain and ground cover: © State of New South Wales (Spatial Services), CC BY 4.0, adapted.",
    "Contours, trees and lamps: City of Sydney.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createSydney } = await code();
    return createSydney(renderer, {
      base: "/cities/sydney/",
      signal,
      onProgress,
    });
  },
};
