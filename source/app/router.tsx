import { defineRoutes, Router, type RouteComponent } from "retend/router";

import { RootLayout } from "@/components/layout/RootLayout";

// Blank slate: all pages were cleared for a rebuild from scratch.
// The individual playground projects and the blog post are preserved
// off-route — add new page routes here as they are built.
const BlankPage: RouteComponent = () => {
  return <></>;
};

const routes = defineRoutes([
  {
    path: "/",
    component: RootLayout,
    metadata: {
      charset: "utf-8",
      twitterCard: "summary_large_image",
      twitterSite: "@adebola_io",
      twitterCreator: "@adebola_io",
    },
    children: [{ path: "/", component: BlankPage }],
  },
]);

export function createRouter() {
  return new Router({ routes, stackMode: true });
}
