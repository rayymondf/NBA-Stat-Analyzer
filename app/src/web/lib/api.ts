import { hc } from "hono/client";
import type { AppType } from "../../server/app.ts";

/** Typed API client: request/response types come straight from the server routes. */
export const api = hc<AppType>("/").api;
