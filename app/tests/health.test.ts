import { describe, expect, it } from "vitest";
import { createApp } from "../src/server/create-app.ts";
import { openDb } from "../src/server/db/client.ts";
import { seedDb } from "./fixtures/seed.ts";

describe("GET /api/health", () => {
  it("reports ok", async () => {
    const res = await createApp(openDb(seedDb())).request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("returns JSON 404 for unknown API routes", async () => {
    const res = await createApp(openDb(seedDb())).request("/api/nope");
    expect(res.status).toBe(404);
  });
});
