import { LOOP_PLACEHOLDERS } from "./loopPlaceholders";

export type TabId = "playground" | "works" | "notes" | "bookmarks";

/** Phones show notes and bookmarks as one wide card per row. */
export type TabLayout = "grid" | "list";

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

export type PhotoFit = "contain" | "cover" | "page";

export type CardImage =
  /** "page" keeps the full width and trims only the foot, under the label. */
  | { kind: "photo"; src: string; alt: string; fit: PhotoFit }
  | LoopImage
  /** Nothing to picture: the name stands in for one. */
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
// filmed at 2x and looped, the newest first. Postcards has no recording yet,
// so it leads with a still.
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
    title: "window-seat",
    href: "/playground/window-seat",
    image: loop(
      "window-seat",
      "A toy train you step into, with a new world after each tunnel"
    ),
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

/** The top of a project's own site. */
function screenshot(slug: string, alt: string): CardImage {
  const src = `/images/home/works/${slug}.webp`;
  return { kind: "photo", src, alt, fit: "page" };
}

export const WORK_CARDS: HomeCard[] = [
  {
    title: "Indigo",
    href: "https://indigoemr.com",
    external: true,
    image: screenshot("indigo", "The inventory page of Indigo"),
  },
  {
    title: "retend",
    href: "https://retend.dev",
    external: true,
    image: screenshot("retend", "A train ticket form beside its retend code"),
  },
  {
    title: "enjoy your day",
    href: "https://enjoy-your-day.adebolaakomolafe.workers.dev",
    external: true,
    image: screenshot(
      "enjoy-your-day",
      "A stack of colourful goals for the day, on a phone"
    ),
  },
  {
    title: "quizwiz",
    href: "https://quizwiz-game.vercel.app",
    external: true,
    image: screenshot("quizwiz", "A question mark in a ring of green circles"),
  },
  {
    title: "cells",
    href: "https://cells.adebolaakomolafe.workers.dev",
    external: true,
    image: screenshot(
      "cells",
      "The cells manual, with code and the values it holds"
    ),
  },
];
