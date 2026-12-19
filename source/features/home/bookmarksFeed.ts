import { Cell } from "retend";
import { BOOKMARKS_API_PATH } from "@/features/bookmarks/paths";
import type { BookmarkCard, BookmarksPage } from "@/features/bookmarks/types";
import type { HomeCard } from "./data";

// Pages already fetched, kept for the visit, so going to an experiment and
// back does not start the list over (and the scroll position still has
// something to land on).
interface LoadedPages {
  items: HomeCard[];
  nextPage: number | null;
}

const loaded: LoadedPages = {
  items: [],
  nextPage: 1,
};

function toHomeCard(bookmark: BookmarkCard): HomeCard {
  return {
    title: bookmark.title,
    subtitle: bookmark.site,
    href: bookmark.link,
    external: true,
    image: bookmark.image
      ? { kind: "photo", src: bookmark.image, alt: "", fit: "cover" }
      : { kind: "wordmark", alt: bookmark.site },
  };
}

/** The bookmarks list, a page at a time from the worker's API. */
export function useBookmarksFeed() {
  const items = Cell.source<HomeCard[]>(loaded.items);
  const nextPage = Cell.source<number | null>(loaded.nextPage);
  const fetchPage = Cell.task(async (page: number, signal: AbortSignal) => {
    const response = await fetch(`${BOOKMARKS_API_PATH}?page=${page}`, {
      signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as BookmarksPage;
  });
  const hasMore = Cell.derived(() => nextPage.get() !== null);
  const failed = Cell.derived(() => Boolean(fetchPage.error.get()));

  // The observer and the task's own settling can both ask for a page in
  // the same moment; the second ask joins the first instead of fetching the
  // same page twice.
  let inFlight: Promise<void> | null = null;

  const fetchNext = async (page: number) => {
    const data = await fetchPage.runWith(page).catch(() => null);
    if (!data) return;
    loaded.items = [...items.get(), ...data.items.map(toHomeCard)];
    loaded.nextPage = data.nextPage;
    Cell.batch(() => {
      items.set(loaded.items);
      nextPage.set(loaded.nextPage);
    });
  };

  /** Fetches the next page, if there is one and none is on its way. */
  const loadMore = () => {
    const page = nextPage.get();
    if (page === null) return Promise.resolve();
    inFlight ??= fetchNext(page).finally(() => {
      inFlight = null;
    });
    return inFlight;
  };

  return { items, hasMore, pending: fetchPage.pending, failed, loadMore };
}
