import type { City } from "../city";
import drawing from "../../../../data/images/cities/tokyo.webp";

const code = () => import("./scene");

export const tokyo: City = {
  drawing,
  code,
  first: ["/cities/tokyo/meta.json", "/cities/tokyo/first/city.pack"],
  hasNight: true,
  timeZone: "Asia/Tokyo",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-115, -215, 122], target: [-14, -62, 8], angle: 46 },
  reach: [4, 1100],
  far: 30000,
  credits: [
    "Buildings, trees, roads and lamps: Project PLATEAU, MLIT Japan (CC BY 4.0).",
    "Roof colours and distant ground: GSI Tiles, Geospatial Information Authority of Japan.",
    "Positions of the two Buddhas: © OpenStreetMap contributors. Lettering: Yuji Boku (OFL).",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createSenso } = await code();
    return createSenso(renderer, {
      base: "/cities/tokyo/",
      signal,
      onProgress,
    });
  },
};
