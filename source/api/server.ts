import type { Hono } from "hono";

interface StaticAssets {
  fetch(request: Request): Promise<Response>;
}

/** What Cloudflare hands the server. `ASSETS` is named in wrangler.toml. */
interface ServerBindings {
  ASSETS: StaticAssets;
}

export interface ServerEnv {
  Bindings: ServerBindings;
}

export type Server = Hono<ServerEnv>;
