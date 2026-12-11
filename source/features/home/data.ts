export type TabId = "playground" | "works" | "notes" | "bookmarks";

/** Phones show notes and bookmarks as one wide card per row. */
export type TabLayout = "grid" | "list";

/** Each mark's size and colour live in HomePage.module.css. */
export type LogoSize = "indigo" | "quizwiz" | "retend" | "enjoy" | "whirlwind";

export type CardImage =
  | { kind: "photo"; src: string; alt: string; fit: "contain" | "cover" }
  | { kind: "logo"; src: string; alt: string; size: LogoSize }
  | { kind: "mask"; alt: string; size: LogoSize }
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
  viewAllHref: string;
  viewAllLabel: string;
  cards: HomeCard[];
}

// Copy, links and pictures from the doop "Portfolio" canvas
// (Split: home / works open / notes open / bookmarks open frames).
export const HOME_TABS: HomeTab[] = [
  {
    id: "playground",
    label: "Playground",
    layout: "grid",
    viewAllHref: "/playground",
    viewAllLabel: "View all playground experiments",
    cards: [
      {
        title: "vinyl-player",
        href: "/playground/vinyl-player",
        image: {
          kind: "photo",
          src: "/images/home/vinyl-player.webp",
          alt: "Four album crates in blue, purple, red and green",
          fit: "contain",
        },
      },
      {
        title: "painting-wheel",
        href: "/playground/painting-wheel",
        image: {
          kind: "photo",
          src: "/images/home/painting-wheel.webp",
          alt: "A ring of paintings fanned out in a wheel",
          fit: "contain",
        },
      },
      {
        title: "css-keyboard",
        href: "/playground/css-keyboard",
        image: {
          kind: "photo",
          src: "/images/home/css-keyboard.webp",
          alt: "A cream keyboard built in CSS",
          fit: "contain",
        },
      },
      {
        title: "wallets",
        href: "/playground/wallets",
        image: {
          kind: "photo",
          src: "/images/home/wallets.webp",
          alt: "A purple woven leather wallet",
          fit: "contain",
        },
      },
      {
        title: "glasses",
        href: "/playground/glasses",
        image: {
          kind: "photo",
          src: "/images/home/glasses.png",
          alt: "A pair of grey square-framed glasses",
          fit: "contain",
        },
      },
    ],
  },
  {
    id: "works",
    label: "Works",
    layout: "grid",
    viewAllHref: "/works",
    viewAllLabel: "View all works",
    cards: [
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
    ],
  },
  {
    id: "notes",
    label: "Notes",
    layout: "list",
    viewAllHref: "/random-notes",
    viewAllLabel: "View all notes",
    cards: [
      {
        title: "#1: sefunmi makes a blog.",
        subtitle: "March 22, 2025",
        date: "2025-03-22",
        href: "/random-notes/1-sefunmi-makes-a-blog",
        image: { kind: "none", alt: "" },
      },
    ],
  },
  {
    id: "bookmarks",
    label: "Bookmarks",
    layout: "list",
    viewAllHref: "/bookmarks",
    viewAllLabel: "View all bookmarks",
    cards: [
      {
        title: "Rebuilding Linear’s delta sync read path",
        subtitle: "Linear",
        href: "https://linear.app/now/rebuilding-delta-sync-read-path",
        external: true,
        image: {
          kind: "photo",
          src: "/images/home/bookmark-linear.webp",
          alt: "",
          fit: "cover",
        },
      },
      {
        title: "The AI Future Is for Everyone",
        subtitle: "The Wall Street Journal",
        href: "https://www.wsj.com/opinion/the-ai-future-is-for-everyone-a0c24e20?mod=hp_opin_pos_2",
        external: true,
        image: {
          kind: "photo",
          src: "/images/home/bookmark-wsj.jpg",
          alt: "",
          fit: "cover",
        },
      },
      {
        title: "Software Is Made Between Commits",
        subtitle: "Zed Blog",
        href: "https://zed.dev/blog/introducing-deltadb",
        external: true,
        image: {
          kind: "photo",
          src: "/images/home/bookmark-zed.webp",
          alt: "",
          fit: "cover",
        },
      },
      {
        title: "Bootstrapping Composer with autoinstall",
        subtitle: "Cursor",
        href: "https://cursor.com/blog/bootstrapping-composer-with-autoinstall",
        external: true,
        image: {
          kind: "photo",
          src: "/images/home/bookmark-cursor.webp",
          alt: "",
          fit: "cover",
        },
      },
    ],
  },
];
