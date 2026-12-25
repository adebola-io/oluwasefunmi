import { Cell, onSetup } from "retend";
import { Outlet, useRouter } from "retend/router";
import type { RouteLoadCompletedEvent } from "retend/router";
import { ScrollRestoration } from "@/components/layout/ScrollRestoration";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import {
  createHistoryMirror,
  RouteHistoryScope,
} from "@/shared/utils/routeHistory";
import classes from "./PageLayout.module.css";

export function RootLayout() {
  const router = useRouter();
  const previous = Cell.source<string | null>(null);
  const routeHistory = { previous };

  // Home, the font page and the experiments are full-bleed; notes sit in
  // the centred reading column.
  const isFullBleed = Cell.derived(() => {
    const route = router.getCurrentRoute().get();
    if (!route) return false;
    const path = route.path;
    return path === "/" || path === "/font" || path.startsWith("/playground/");
  });

  const containerClass = Cell.derived(() => {
    if (isFullBleed.get()) return "contents";
    return classes.main;
  });

  // Back links need the page the visitor came from; follow the router's
  // history to know it.
  const route = router.getCurrentRoute();
  const mirror = createHistoryMirror(route.peek()?.fullPath ?? null);
  route.listen((next) => previous.set(mirror.follow(next.fullPath)));
  onSetup(() => {
    const handleLoad = (event: RouteLoadCompletedEvent) => {
      previous.set(mirror.record(event));
    };
    router.addEventListener("routeloadcompleted", handleLoad);
    return () => {
      router.removeEventListener("routeloadcompleted", handleLoad);
    };
  });

  return (
    <RouteHistoryScope.Provider value={routeHistory}>
      <div class={classes.layout}>
        <ScrollRestoration />
        <NavigationProgress />
        <main class={containerClass}>
          <Outlet />
        </main>
      </div>
    </RouteHistoryScope.Provider>
  );
}
