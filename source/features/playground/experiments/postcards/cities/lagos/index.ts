import type { City } from "../city";
import drawing from "../../../../data/images/cities/lagos.webp";

export const lagos: City = {
  drawing,
  hasNight: true,
  opening: { eye: [-324, 171, 195], target: [36, -30, 42], angle: 36 },
  reach: [14, 1500],
  lowest: () => 2.2,
  credits: [
    "Map: © OpenStreetMap contributors, Overture Maps.",
    "Building heights: Google Open Buildings (CC BY 4.0).",
    "Aerial imagery: Maxar 2019, via OpenAerialMap (CC BY-NC 4.0).",
    "Wall and ground surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createLagos } = await import("./scene");
    return createLagos(renderer, {
      base: "/cities/lagos/",
      signal,
      onProgress,
    });
  },
};
