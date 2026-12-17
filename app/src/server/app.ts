import { createApp } from "./create-app.ts";
import { openDb } from "./db/client.ts";

export type { AppType } from "./create-app.ts";
export default createApp(openDb());
