import { registerBookmarksApi } from "@/features/bookmarks/api";
import type { Server } from "./server";

export function registerApiRoutes(app: Server) {
  app.get("/__api", (c) => c.text("The server is running."));
  registerBookmarksApi(app);
  app.all("/__api/*", (c) => c.text("Not found", 404));
}
