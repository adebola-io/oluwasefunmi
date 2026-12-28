import type { City } from "../city";
import drawing from "../../../../data/images/cities/lagos.webp";

const code = () => import("./scene");

export const lagos: City = {
  drawing,
  code,
  first: ["/cities/lagos/meta.json", "/cities/lagos/first/city.pack"],
  hasNight: true,
  timeZone: "Africa/Lagos",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-324, 171, 195], target: [36, -30, 42], angle: 36 },
  reach: [14, 1500],
  lowest: () => 2.2,
  credits: [
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Building heights: Google Open Buildings (CC BY 4.0).",
    "Aerial imagery: Maxar 2019, via OpenAerialMap (CC BY-NC 4.0).",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createLagos } = await code();
    return createLagos(renderer, {
      base: "/cities/lagos/",
      signal,
      onProgress,
    });
  },
};
