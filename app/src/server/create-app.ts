import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import type { Db } from "./db/client.ts";
import {
  compareQuery,
  gameIdParam,
  gamesQuery,
  leadersQuery,
  playerIdParam,
  scheduleQuery,
  searchQuery,
  seasonQuery,
} from "./params.ts";
import { createGameContextService } from "./services/gameContext.ts";
import { createGameService } from "./services/games.ts";
import { activeModel, lastRefresh, latestSeason, seasons } from "./services/meta.ts";
import { createModelService } from "./services/model.ts";
import { createPlayerService } from "./services/players.ts";
import { createScheduleService } from "./services/schedule.ts";
import { createShootingService } from "./services/shooting.ts";

/** Services share one database and their in-memory caches. */
export function createServices(db: Db) {
  const schedule = createScheduleService(db);
  return {
    db,
    players: createPlayerService(db),
    shooting: createShootingService(db),
    model: createModelService(db),
    games: createGameService(db),
    schedule,
    gameContext: createGameContextService(db, schedule),
  };
}
export type Services = ReturnType<typeof createServices>;

/** Build the API around a database. Tests pass a small seeded database. */
export function createApp(dbOrServices: Db | Services) {
  const { db, players, shooting, model, games, schedule, gameContext } =
    "players" in dbOrServices ? dbOrServices : createServices(dbOrServices);

  const resolveSeason = (season: string | undefined) => season ?? latestSeason(db);
  const noData = { error: "No NBA data yet. Run refresh-data.bat first." };

  const api = new Hono()
    .get("/health", (c) => c.json({ ok: true }))
    .get("/meta", (c) =>
      c.json({
        seasons: seasons(db),
        lastRefresh: lastRefresh(db),
        model: activeModel(db)?.version ?? null,
      }),
    )
    .get("/leaders", zValidator("query", leadersQuery), (c) => {
      const q = c.req.valid("query");
      const season = resolveSeason(q.season);
      if (!season) return c.json(noData, 503);
      const list = players.leaders(season, q.seasonType, q.stat, q.limit);
      return c.json({ season, seasonType: q.seasonType, stat: q.stat, players: list }, 200);
    })
    .get("/teams", (c) => c.json(schedule.teams(), 200))
    .get("/schedule", zValidator("query", scheduleQuery), (c) => {
      const q = c.req.valid("query");
      const byAbbr = new Map(schedule.teams().map((t) => [t.abbr, t.teamId]));
      const teamIds = (q.teams ?? []).map((a) => byAbbr.get(a));
      if (teamIds.some((id) => id === undefined)) {
        return c.json({ error: `Unknown team: ${q.teams?.join(", ")}` }, 400);
      }
      if (q.from && q.to && q.from > q.to) {
        return c.json({ error: "from must be on or before to" }, 400);
      }
      return c.json(schedule.list({ ...q, teamIds: teamIds as number[] }), 200);
    })
    .get("/games", zValidator("query", gamesQuery), (c) => {
      return c.json(games.onDate(c.req.valid("query").date), 200);
    })
    .get("/games/:gameId/info", zValidator("param", gameIdParam), (c) => {
      const info = schedule.byId(c.req.valid("param").gameId);
      if (!info) return c.json({ error: "Game not found" }, 404);
      return c.json(info, 200);
    })
    .get("/games/:gameId/context", zValidator("param", gameIdParam), (c) => {
      const ctx = gameContext.context(c.req.valid("param").gameId);
      if (!ctx) return c.json({ error: "Game not found" }, 404);
      return c.json(ctx, 200);
    })
    .get("/games/:gameId", zValidator("param", gameIdParam), (c) => {
      const game = games.detail(c.req.valid("param").gameId);
      if (!game) return c.json({ error: "Game not found" }, 404);
      return c.json(game, 200);
    })
    .get("/players/search", zValidator("query", searchQuery), (c) => {
      const { q, limit } = c.req.valid("query");
      return c.json(players.search(q, limit));
    })
    .get(
      "/players/:id",
      zValidator("param", playerIdParam),
      zValidator("query", seasonQuery),
      (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");
        const season = resolveSeason(q.season);
        if (!season) return c.json(noData, 503);
        const profile = players.profile(id, season, q.seasonType);
        if (!profile) return c.json({ error: `Player ${id} not found` }, 404);
        return c.json(profile, 200);
      },
    )
    .get(
      "/players/:id/games",
      zValidator("param", playerIdParam),
      zValidator("query", seasonQuery),
      (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");
        const season = resolveSeason(q.season);
        if (!season) return c.json(noData, 503);
        return c.json(players.gameLog(id, season, q.seasonType), 200);
      },
    )
    .get(
      "/players/:id/shooting",
      zValidator("param", playerIdParam),
      zValidator("query", seasonQuery),
      (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");
        const season = resolveSeason(q.season);
        if (!season) return c.json(noData, 503);
        return c.json(shooting.shooting(id, season, q.seasonType), 200);
      },
    )
    .get(
      "/players/:id/impact",
      zValidator("param", playerIdParam),
      zValidator("query", seasonQuery),
      (c) => {
        const { id } = c.req.valid("param");
        const season = resolveSeason(c.req.valid("query").season);
        if (!season) return c.json(noData, 503);
        return c.json(players.impact(id, season), 200);
      },
    )
    .get("/compare", zValidator("query", compareQuery), (c) => {
      const q = c.req.valid("query");
      const season = resolveSeason(q.season);
      if (!season) return c.json(noData, 503);
      const profiles = q.ids.map((id) => players.profile(id, season, q.seasonType));
      const missing = q.ids.filter((_, i) => !profiles[i]);
      if (missing.length) return c.json({ error: `Players not found: ${missing.join(", ")}` }, 404);
      return c.json({ season, seasonType: q.seasonType, players: profiles }, 200);
    })
    .get(
      "/model/:id",
      zValidator("param", playerIdParam),
      zValidator("query", seasonQuery),
      (c) => {
        const { id } = c.req.valid("param");
        const q = c.req.valid("query");
        const season = resolveSeason(q.season);
        if (!season) return c.json(noData, 503);
        const result = model.playerVsModel(id, season, q.seasonType);
        if (!result) return c.json({ error: "No active model. Run nba-pipeline train." }, 503);
        return c.json(result, 200);
      },
    );

  return new Hono()
    .route("/api", api)
    .notFound((c) => c.json({ error: "Not found" }, 404))
    .onError((err, c) => {
      console.error(err);
      return c.json({ error: "Internal error" }, 500);
    });
}

export type AppType = ReturnType<typeof createApp>;
