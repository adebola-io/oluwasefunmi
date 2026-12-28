import type { City } from "../city";
import drawing from "../../../../data/images/cities/paris.webp";

const code = () => import("./scene");

export const paris: City = {
  drawing,
  code,
  first: ["/cities/paris/meta.json", "/cities/paris/first/city.pack"],
  hasNight: true,
  timeZone: "Europe/Paris",
  fireworks: () => import("./fireworks").then(({ plan }) => plan),
  opening: { eye: [-430, -600, 560], target: [0, -10, 122], angle: 44 },
  reach: [9, 1500],
  credits: [
    "Buildings, laser heights and aerial photos: IGN (BD TOPO, LiDAR HD), Licence Ouverte.",
    "Trees and street lamps: Ville de Paris open data.",
    "Map: © OpenStreetMap contributors, Overture Maps.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createParis } = await code();
    return createParis(renderer, {
      base: "/cities/paris/",
      signal,
      onProgress,
    });
  },
};
