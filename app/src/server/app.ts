import { Hono } from "hono";

const api = new Hono().get("/health", (c) => c.json({ ok: true }));

const app = new Hono().route("/api", api);

export type AppType = typeof app;
export default app;
