import type { City } from "../city";
import drawing from "../../../../data/images/cities/rome.webp";

const code = () => import("./scene");

export const rome: City = {
  drawing,
  code,
  first: ["/cities/rome/meta.json", "/cities/rome/first/city.pack"],
  hasNight: true,
  timeZone: "Europe/Rome",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-320, -190, 300], target: [-22, -14, -4], angle: 45 },
  reach: [6, 1300],
  credits: [
    "Map and heights: Regione Lazio, topographic database 2020 (CC BY 4.0).",
    "Streets and places: © OpenStreetMap contributors, Overture Maps.",
    "Tree positions and roof colours: an aerial photo on OpenAerialMap (CC BY 4.0).",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createRome } = await code();
    return createRome(renderer, {
      base: "/cities/rome/",
      signal,
      onProgress,
    });
  },
};
