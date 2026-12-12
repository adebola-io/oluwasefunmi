/// <reference types="vite/client" />
import { hydrate } from "retend-server/client";
import { RetendDevTools } from "retend-web-devtools";
import { createRouter } from "./router";

declare global {
  /** Set by index.html: resolves once every head stylesheet has loaded. */
  var __booted: Promise<void> | undefined;
}

// Safari runs this module while the head's later stylesheets are still
// downloading. Anything that reads styles before then (the pen measures the
// name; hydration measures and sets classes) would see a half-styled page,
// so hydration waits for them. The server's HTML is already on screen.
void Promise.resolve(globalThis.__booted)
  .then(() =>
    // The devtools package resolves to a pass-through in production builds.
    hydrate(createRouter, {
      wrap(root) {
        return RetendDevTools({ children: root });
      },
    })
  )
  .catch((error) => {
    reportError(error);
  });
