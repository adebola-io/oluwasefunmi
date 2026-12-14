import { LOOP_PLACEHOLDERS } from "./loopPlaceholders";

export type TabId = "playground" | "works" | "notes" | "bookmarks";

/** Phones show notes and bookmarks as one wide card per row. */
export type TabLayout = "grid" | "list";

/** Each mark's size and colour live in HomePage.module.css. */
export type LogoSize =
  | "indigo"
  | "quizwiz"
  | "retend"
  | "enjoy"
  | "whirlwind"
  | "vizitly";

/**
 * A short looping recording (H.264, plays everywhere), its first frame, and
 * that frame as a CSS gradient to paint before either loads.
 */
export interface LoopImage {
  kind: "loop";
  src: string;
  poster: string;
  placeholder: string;
  alt: string;
}

export type CardImage =
  | { kind: "photo"; src: string; alt: string; fit: "contain" | "cover" }
  | LoopImage
  | { kind: "logo"; src: string; alt: string; size: LogoSize }
  | { kind: "mask"; alt: string; size: LogoSize }
  /** No mark exists yet: the name stands in for one. */
  | { kind: "wordmark"; alt: string }
  | { kind: "none"; alt: string };

export interface HomeCard {
  title: string;
  subtitle?: string;
  /** Machine-readable form of the date shown as the subtitle. */
  date?: string;
  href: string;
  external?: boolean;
  image: CardImage;
}

export interface HomeTab {
  id: TabId;
  label: string;
  layout: TabLayout;
}

export const HOME_TABS: HomeTab[] = [
  { id: "playground", label: "Playground", layout: "grid" },
  { id: "works", label: "Works", layout: "grid" },
  { id: "notes", label: "Notes", layout: "list" },
  { id: "bookmarks", label: "Bookmarks", layout: "list" },
];

export const DEFAULT_TAB: TabId = "playground";

export function isTabId(value: string | null | undefined): value is TabId {
  return HOME_TABS.some((tab) => tab.id === value);
}

function loop(slug: string, alt: string): CardImage {
  const base = `/images/home/playground/${slug}`;
  return {
    kind: "loop",
    src: `${base}.mp4`,
    poster: `${base}.webp`,
    placeholder: LOOP_PLACEHOLDERS[slug] ?? "none",
    alt,
  };
}

// Every experiment, each card a short screen recording of its main motion,
// filmed at 2x and looped. Postcards has no recording yet, so it leads with a
// still, and the design's order follows it.
export const PLAYGROUND_CARDS: HomeCard[] = [
  // No recording filmed yet: a still of the scatter stands in, so the
  // experiment is still listed. Swap in loop("postcards", ...) once one exists.
  {
    title: "postcards",
    href: "/playground/postcards",
    image: {
      kind: "photo",
      src: "/images/home/playground/postcards.webp",
      alt: "Perforated postcards scattered across a black page",
      fit: "cover",
    },
  },
  {
    title: "vinyl-player",
    href: "/playground/vinyl-player",
    image: loop(
      "vinyl-player",
      "A record sliding out of its sleeve and spinning"
    ),
  },
  {
    title: "painting-wheel",
    href: "/playground/painting-wheel",
    image: loop("painting-wheel", "A wheel of paintings turning"),
  },
  {
    title: "css-keyboard",
    href: "/playground/css-keyboard",
    image: loop("css-keyboard", "Keys pressing on a cream CSS keyboard"),
  },
  {
    title: "wallets",
    href: "/playground/wallets",
    image: loop("wallets", "A wallet opening to fan out its cards"),
  },
  {
    title: "glasses",
    href: "/playground/glasses",
    image: loop("glasses", "Glasses frames switching one after another"),
  },
  {
    title: "movie-canvas",
    href: "/playground/movie-canvas",
    image: loop("movie-canvas", "A wall of movie posters panning past"),
  },
  {
    title: "three-dimensional-marquee",
    href: "/playground/three-dimensional-marquee",
    image: loop(
      "three-dimensional-marquee",
      "Text running round a turning ring"
    ),
  },
  {
    title: "ripple-effect",
    href: "/playground/ripple-effect",
    image: loop("ripple-effect", "A ripple spreading across a grid of buttons"),
  },
  {
    title: "curved-css-solid",
    href: "/playground/curved-css-solid",
    image: loop("curved-css-solid", "A curved solid built in CSS, turning"),
  },
];

export const WORK_CARDS: HomeCard[] = [
  {
    title: "Indigo",
    href: "https://indigoemr.com",
    external: true,
    image: { kind: "mask", alt: "Indigo logo", size: "indigo" },
  },
  {
    title: "retend",
    href: "https://retend.dev",
    external: true,
    image: {
      kind: "logo",
      src: "/images/home/retend-logo.svg",
      alt: "retend logo",
      size: "retend",
    },
  },
  {
    title: "enjoy your day",
    href: "https://enjoy-your-day.pages.dev",
    external: true,
    image: {
      kind: "logo",
      src: "/images/home/enjoy-your-day.png",
      alt: "enjoy your day logo",
      size: "enjoy",
    },
  },
  {
    title: "quizwiz",
    href: "https://quizwiz-game.vercel.app",
    external: true,
    image: { kind: "mask", alt: "quizwiz logo", size: "quizwiz" },
  },
  {
    title: "whirlwind",
    href: "https://github.com/adebola-io/whirlwind",
    external: true,
    image: {
      kind: "logo",
      src: "/images/home/whirlwind-logo.svg",
      alt: "whirlwind logo",
      size: "whirlwind",
    },
  },
  {
    title: "vizitly",
    href: "https://www.vizitly.io",
    external: true,
    image: {
      kind: "logo",
      src: "/images/home/vizitly-logo.svg",
      alt: "vizitly logo",
      size: "vizitly",
    },
  },
  {
    title: "cells",
    href: "https://github.com/adebola-io/cells",
    external: true,
    image: { kind: "wordmark", alt: "cells" },
  },
  {
    title: "siphon",
    href: "https://www.npmjs.com/package/siphon-cli",
    external: true,
    image: { kind: "wordmark", alt: "siphon" },
  },
];
