import type { City } from "../city";
import drawing from "../../../../data/images/cities/london.webp";

const code = () => import("./scene");

export const london: City = {
  drawing,
  code,
  first: ["/cities/london/meta.json", "/cities/london/first/city.pack"],
  hasNight: true,
  timeZone: "Europe/London",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [255, 190, 235], target: [-30, -70, 34], angle: 45 },
  reach: [12, 1500],
  lowest: () => 3.2,
  credits: [
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Heights: Environment Agency lidar, Open Government Licence v3.0.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createWestminster } = await code();
    return createWestminster(renderer, {
      base: "/cities/london/",
      signal,
      onProgress,
    });
  },
};
