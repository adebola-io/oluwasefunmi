import { Cell } from "retend";
import { Outlet, useRouter } from "retend/router";
import { ScrollRestoration } from "@/components/layout/ScrollRestoration";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import classes from "./PageLayout.module.css";

export function RootLayout() {
  const router = useRouter();

  // The new home page and playground detail pages are full-bleed; every
  // other page sits in the centred column.
  const isFullBleed = Cell.derived(() => {
    const route = router.getCurrentRoute().get();
    if (!route) return false;
    const path = route.path;
    return (
      path === "/" ||
      (path.startsWith("/playground/") && path !== "/playground")
    );
  });

  const containerClass = Cell.derived(() => {
    if (isFullBleed.get()) return "contents";
    return classes.main;
  });

  return (
    <div class={classes.layout}>
      <ScrollRestoration />
      <NavigationProgress />
      <main class={containerClass}>
        <Outlet />
      </main>
    </div>
  );
}
