import type { City } from "../city";
import drawing from "../../../../data/images/cities/tokyo.webp";

export const tokyo: City = {
  drawing,
  hasNight: true,
  opening: { eye: [-115, -215, 122], target: [-14, -62, 8], angle: 46 },
  reach: [4, 1100],
  far: 30000,
  credits: [
    "Buildings, trees, roads and lamps: Project PLATEAU, MLIT Japan (CC BY 4.0).",
    "Roof colours and distant ground: GSI Tiles, Geospatial Information Authority of Japan.",
    "Positions of the two Buddhas: © OpenStreetMap contributors. Lettering: Yuji Boku (OFL).",
    "Walls, shopfronts, gate statues and ground surfaces, and the drawing, made with Gemini.",
  ],
  async load(renderer, { signal, onProgress }) {
    const { createSenso } = await import("./scene");
    return createSenso(renderer, {
      base: "/cities/tokyo/",
      signal,
      onProgress,
    });
  },
};
