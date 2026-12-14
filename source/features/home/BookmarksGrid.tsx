import { Cell, For, If, onConnected } from "retend";
import { useBookmarksFeed } from "./bookmarksFeed";
import { TabGrid } from "./TabGrid";
import classes from "./HomePage.module.css";

// One row's worth at either width (two or three across).
const PLACEHOLDERS = [0, 1, 2, 3, 4, 5];
/** How far below the window the next page starts loading, in px. */
const LOOKAHEAD = 800;

function Placeholder() {
  return (
    <li class={classes.gridItem} aria-hidden="true">
      <span class={[classes.shot, classes.shotLoading]} />
    </li>
  );
}

/**
 * Bookmarks a page at a time: the next page is fetched as the end of the
 * grid comes near, so the whole collection never loads at once.
 */
export function BookmarksGrid() {
  const { items, hasMore, pending, failed, loadMore } = useBookmarksFeed();
  const sentinelRef = Cell.source<HTMLElement | null>(null);
  const showPlaceholders = Cell.derived(
    () => pending.get() || (items.get().length === 0 && !failed.get())
  );

  const retry = () => {
    void loadMore();
  };

  // The panel is display:none while another tab is open, so the sentinel
  // only meets the viewport once Bookmarks is showing.
  onConnected(sentinelRef, (sentinel) => {
    let filling = false;
    let connected = true;
    const inReach = () => {
      const box = sentinel.getBoundingClientRect();
      return box.height > 0 && box.top < window.innerHeight + LOOKAHEAD;
    };

    // Keep fetching while the end of the grid is still within reach (a
    // tall window can hold more than one page), one page at a time.
    const fill = async () => {
      if (filling) return;
      filling = true;
      while (connected && !failed.get() && inReach()) {
        const before = items.get().length;
        await loadMore();
        if (items.get().length === before) break;
        await new Promise(requestAnimationFrame);
      }
      filling = false;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void fill();
      },
      { rootMargin: `0px 0px ${LOOKAHEAD}px 0px` }
    );
    observer.observe(sentinel);
    return () => {
      connected = false;
      observer.disconnect();
    };
  });

  return (
    <div aria-busy={pending}>
      <TabGrid cards={items} layout="list">
        {If(showPlaceholders, () => For(PLACEHOLDERS, () => <Placeholder />))}
      </TabGrid>
      {If(failed, () => (
        <p class={classes.feedError}>
          Bookmarks did not load.{" "}
          <button type="button" class={classes.feedRetry} onClick={retry}>
            Try again
          </button>
        </p>
      ))}
      {If(hasMore, () => (
        <span ref={sentinelRef} class={classes.sentinel} aria-hidden="true" />
      ))}
    </div>
  );
}
