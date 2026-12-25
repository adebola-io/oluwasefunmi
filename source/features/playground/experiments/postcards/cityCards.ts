import capeTownCard from "../../data/images/cities/cape-town-card.avif";
import capeTownFallback from "../../data/images/cities/cape-town-card.webp";
import lagosCard from "../../data/images/cities/lagos-card.avif";
import lagosFallback from "../../data/images/cities/lagos-card.webp";
import londonCard from "../../data/images/cities/london-card.avif";
import londonFallback from "../../data/images/cities/london-card.webp";
import newYorkCard from "../../data/images/cities/new-york-card.avif";
import newYorkFallback from "../../data/images/cities/new-york-card.webp";
import parisCard from "../../data/images/cities/paris-card.avif";
import parisFallback from "../../data/images/cities/paris-card.webp";
import rioCard from "../../data/images/cities/rio-card.avif";
import rioFallback from "../../data/images/cities/rio-card.webp";
import romeCard from "../../data/images/cities/rome-card.avif";
import romeFallback from "../../data/images/cities/rome-card.webp";
import sydneyCard from "../../data/images/cities/sydney-card.avif";
import sydneyFallback from "../../data/images/cities/sydney-card.webp";
import tajMahalCard from "../../data/images/cities/taj-mahal-card.avif";
import tajMahalFallback from "../../data/images/cities/taj-mahal-card.webp";
import tokyoCard from "../../data/images/cities/tokyo-card.avif";
import tokyoFallback from "../../data/images/cities/tokyo-card.webp";
import { CITY_PLACEHOLDERS } from "./cityPlaceholders";
import type { City } from "./cities/city";
import { capeTown } from "./cities/cape-town";
import { lagos } from "./cities/lagos";
import { london } from "./cities/london";
import { newYork } from "./cities/new-york";
import { paris } from "./cities/paris";
import { rio } from "./cities/rio";
import { rome } from "./cities/rome";
import { sydney } from "./cities/sydney";
import { tajMahal } from "./cities/taj-mahal";
import { tokyo } from "./cities/tokyo";

/** What a postcard needs to know about the city behind it. */
export interface CityCard {
  name: string;
  imageUrl: string;
  /** The same picture as WebP, for browsers that cannot read AVIF. */
  fallbackUrl: string;
  placeholderGradient: string;
  country: string;
  city: City;
}

export const cityCards: CityCard[] = [
  {
    name: "Lagos",
    country: "Nigeria",
    imageUrl: lagosCard,
    fallbackUrl: lagosFallback,
    placeholderGradient: CITY_PLACEHOLDERS.lagos,
    city: lagos,
  },
  {
    name: "New York",
    country: "United States",
    imageUrl: newYorkCard,
    fallbackUrl: newYorkFallback,
    placeholderGradient: CITY_PLACEHOLDERS["new-york"],
    city: newYork,
  },
  {
    name: "Paris",
    country: "France",
    imageUrl: parisCard,
    fallbackUrl: parisFallback,
    placeholderGradient: CITY_PLACEHOLDERS.paris,
    city: paris,
  },
  {
    name: "Rome",
    country: "Italy",
    imageUrl: romeCard,
    fallbackUrl: romeFallback,
    placeholderGradient: CITY_PLACEHOLDERS.rome,
    city: rome,
  },
  {
    name: "London",
    country: "United Kingdom",
    imageUrl: londonCard,
    fallbackUrl: londonFallback,
    placeholderGradient: CITY_PLACEHOLDERS.london,
    city: london,
  },
  {
    name: "Cape Town",
    country: "South Africa",
    imageUrl: capeTownCard,
    fallbackUrl: capeTownFallback,
    placeholderGradient: CITY_PLACEHOLDERS["cape-town"],
    city: capeTown,
  },
  {
    name: "Rio de Janeiro",
    country: "Brazil",
    imageUrl: rioCard,
    fallbackUrl: rioFallback,
    placeholderGradient: CITY_PLACEHOLDERS.rio,
    city: rio,
  },
  {
    name: "Tokyo",
    country: "Japan",
    imageUrl: tokyoCard,
    fallbackUrl: tokyoFallback,
    placeholderGradient: CITY_PLACEHOLDERS.tokyo,
    city: tokyo,
  },
  {
    name: "Sydney",
    country: "Australia",
    imageUrl: sydneyCard,
    fallbackUrl: sydneyFallback,
    placeholderGradient: CITY_PLACEHOLDERS.sydney,
    city: sydney,
  },
  {
    name: "Agra",
    country: "India",
    imageUrl: tajMahalCard,
    fallbackUrl: tajMahalFallback,
    placeholderGradient: CITY_PLACEHOLDERS["taj-mahal"],
    city: tajMahal,
  },
];
