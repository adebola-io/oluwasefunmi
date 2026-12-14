import { Hono } from "hono";
import { registerApiRoutes } from "./source/api";
import { registerRedirects } from "./source/api/redirects";

const app = new Hono();

registerApiRoutes(app);
registerRedirects(app);

app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
