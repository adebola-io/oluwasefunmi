import { Cell, onSetup } from "retend";
import { useRouter } from "retend/router";
import classes from "./NavigationProgress.module.css";

/** Navigations faster than this never show the bar, so it doesn't flicker. */
const SHOW_DELAY_MS = 120;
/** Give up on a navigation that never settles, so the bar can't get stuck. */
const MAX_WAIT_MS = 20_000;

/**
 * Shows a progress bar while the router is loading a route (mostly the wait
 * for a page's code to download). The router sets `isNavigating` for the
 * whole of every navigation, including back/forward, so the bar starts on the
 * router's navigation events and finishes when that flag clears.
 */
export function NavigationProgress() {
  const router = useRouter();
  const progress = Cell.source(0);
  const visible = Cell.source(false);
  const style = Cell.derived(() => ({
    transform: `scaleX(${progress.get()})`,
  }));

  onSetup(() => {
    let active = false;
    let startedAt = 0;
    let frame = 0;
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const clearTimers = () => {
      for (const id of timers) window.clearTimeout(id);
      timers.clear();
    };

    // Creep towards 90% while waiting; the last stretch waits for the page.
    const trickle = () => {
      progress.set(progress.get() + (0.9 - progress.get()) * 0.12);
      later(trickle, 300);
    };

    const finish = () => {
      active = false;
      clearTimers();
      if (!visible.get()) return;
      progress.set(1);
      later(() => visible.set(false), 220);
      later(() => progress.set(0), 600);
    };

    const watch = () => {
      const timedOut = performance.now() - startedAt > MAX_WAIT_MS;
      if (!router.isNavigating || timedOut) finish();
      else frame = requestAnimationFrame(watch);
    };

    const start = () => {
      if (active) return;
      active = true;
      startedAt = performance.now();
      clearTimers();
      later(() => {
        Cell.batch(() => {
          progress.set(0.08);
          visible.set(true);
        });
        later(trickle, 300);
      }, SHOW_DELAY_MS);
      frame = requestAnimationFrame(watch);
    };

    router.addEventListener("beforenavigate", start);
    // router.back() skips "beforenavigate" but still fires "routechange".
    router.addEventListener("routechange", start);

    return () => {
      router.removeEventListener("beforenavigate", start);
      router.removeEventListener("routechange", start);
      cancelAnimationFrame(frame);
      clearTimers();
    };
  });

  return (
    <div
      class={classes.bar}
      data-visible={visible}
      style={style}
      aria-hidden="true"
    />
  );
}
