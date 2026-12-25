import { createScope, type Cell } from "retend";
import type { RouteLoadCompletedEvent } from "retend/router";

export interface RouteHistory {
  /** The page the visitor came from inside the site, or null if they landed here. */
  previous: Cell<string | null>;
}

export const RouteHistoryScope = createScope<RouteHistory>("RouteHistory");

/**
 * Mirrors the router's in-app history stack from its load events (the
 * router keeps its own stack private), and returns the listener plus a way
 * to read the entry before the current one.
 */
export function createHistoryMirror(initialPath: string | null) {
  const stack: string[] = initialPath ? [initialPath] : [];

  const record = (event: RouteLoadCompletedEvent) => {
    const { fullPath, replace, newHistoryLength, oldHistoryLength } = event;
    // The first load reports the page already at the top.
    if (stack.at(-1) === fullPath && newHistoryLength >= oldHistoryLength) {
      return stack.at(-2) ?? null;
    }
    if (replace || newHistoryLength === oldHistoryLength) {
      if (stack.length === 0) stack.push(fullPath);
      else stack[stack.length - 1] = fullPath;
    } else if (newHistoryLength > oldHistoryLength) {
      stack.push(fullPath);
    } else {
      stack.length = Math.max(newHistoryLength - 1, 0);
      stack.push(fullPath);
    }
    return stack.at(-2) ?? null;
  };

  /** The browser's own back button reports no load, only the page it is at. */
  const follow = (fullPath: string) => {
    const at = stack.indexOf(fullPath);
    if (at !== -1) stack.length = at + 1;
    return stack.at(-2) ?? null;
  };

  return { record, follow };
}

/** How a back link names the page it returns to. */
export function describePath(fullPath: string) {
  const path = fullPath.split(/[?#]/)[0] || "/";
  if (path === "/") return "back to home";
  if (path === "/font") return "back to Busayomi";

  const playground = path.match(/^\/playground\/([^/]+)/);
  if (playground) return `back to ${playground[1]}`;
  if (path.startsWith("/random-notes/")) return "back to the note";
  return "back";
}
