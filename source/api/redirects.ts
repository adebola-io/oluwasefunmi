import type { Server } from "./server";

/**
 * The old list pages, now tabs on the home page. Permanent redirects keep
 * existing links (and search results) landing on the right tab.
 */
export const LIST_PAGE_REDIRECTS: Record<string, string> = {
  "/playground": "/",
  "/works": "/?tab=works",
  "/random-notes": "/?tab=notes",
  "/bookmarks": "/?tab=bookmarks",
};

export function registerRedirects(app: Server) {
  for (const [from, to] of Object.entries(LIST_PAGE_REDIRECTS)) {
    app.get(from, (c) => c.redirect(to, 301));
    app.get(`${from}/`, (c) => c.redirect(to, 301));
  }
}
