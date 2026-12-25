import { Hono } from "hono";
import { registerApiRoutes } from "./source/api";
import { registerRedirects } from "./source/api/redirects";
import type { ServerEnv } from "./source/api/server";

const app = new Hono<ServerEnv>();

registerApiRoutes(app);
registerRedirects(app);

app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
