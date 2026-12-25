import type { Server } from "@/api/server";
import { bookmarks } from "./data/bookmarks";
import { BOOKMARK_THUMBNAILS } from "./data/thumbnails";
import { BOOKMARKS_API_PATH } from "./paths";
import type { BookmarkCard, BookmarksPage } from "./types";
/** A multiple of both grid widths (two and three across). */
export const BOOKMARKS_PAGE_SIZE = 12;

/** Titles often end with the site's name, which the card already shows. */
function trimTitle(title: string, siteName: string) {
  for (const separator of [" - ", " | ", " — ", " · "]) {
    const suffix = `${separator}${siteName}`;
    if (siteName && title.endsWith(suffix)) {
      return title.slice(0, -suffix.length);
    }
  }
  return title;
}

function toCard(bookmark: (typeof bookmarks)[number]): BookmarkCard {
  const { title, siteName } = bookmark.openGraph;
  const hostname = new URL(bookmark.link).hostname.replace(/^www\./, "");
  const site = siteName || hostname;
  return {
    id: bookmark.id,
    title: trimTitle(title, site),
    site,
    link: bookmark.link,
    image: BOOKMARK_THUMBNAILS.has(bookmark.id)
      ? `/images/bookmarks/${bookmark.id}.webp`
      : null,
  };
}

export function getBookmarksPage(page: number): BookmarksPage {
  const index = Number.isInteger(page) && page > 0 ? page : 1;
  const start = (index - 1) * BOOKMARKS_PAGE_SIZE;
  const end = start + BOOKMARKS_PAGE_SIZE;
  return {
    items: bookmarks.slice(start, end).map(toCard),
    nextPage: end < bookmarks.length ? index + 1 : null,
  };
}

export function registerBookmarksApi(app: Server) {
  app.get(BOOKMARKS_API_PATH, (c) => {
    const page = Number(c.req.query("page") ?? "1");
    c.header("cache-control", "public, max-age=300");
    return c.json(getBookmarksPage(page));
  });
}
