/// <reference types="vite/client" />
import { hydrate } from "retend-server/client";
import { createRouter } from "./router";

async function start() {
  if (import.meta.env.DEV) {
    const { RetendDevTools } = await import("retend-web-devtools");
    await hydrate(createRouter, {
      wrap(root) {
        return RetendDevTools({ children: root });
      },
    });
    return;
  }

  await hydrate(createRouter);
}

start().catch((error) => {
  reportError(error);
});
