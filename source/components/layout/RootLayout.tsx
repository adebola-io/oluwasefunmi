import { Outlet } from "retend/router";
import { ScrollRestoration } from "@/components/layout/ScrollRestoration";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import classes from "./PageLayout.module.css";

export function RootLayout() {
  return (
    <div class={classes.layout}>
      <ScrollRestoration />
      <NavigationProgress />
      <main class={classes.main}>
        <Outlet />
      </main>
    </div>
  );
}
