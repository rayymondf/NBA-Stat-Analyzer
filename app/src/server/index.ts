import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import api from "./app.ts";

const port = Number(process.env.PORT ?? 8000);

const server = new Hono()
  .route("/", api)
  .use("/*", serveStatic({ root: "./dist/client" }))
  // Single-page app: any unknown path gets index.html so the client router can handle it.
  .get("*", serveStatic({ path: "./dist/client/index.html" }));

serve({ fetch: server.fetch, port }, () => {
  console.log(`NBA Stat Analyzer running at http://localhost:${port}`);
});
