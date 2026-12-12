/** One bookmark as the home grid shows it. */
export interface BookmarkCard {
  id: string;
  title: string;
  site: string;
  link: string;
  /** A local preview, or null when the page has no usable picture. */
  image: string | null;
}

export interface BookmarksPage {
  items: BookmarkCard[];
  /** The page to ask for next, or null after the last one. */
  nextPage: number | null;
}
