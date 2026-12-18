import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/server/create-app.ts";
import { openDb } from "../src/server/db/client.ts";
import {
  AVERAGE,
  CENTER,
  GAME1,
  GAME2,
  NO_BOX,
  PLAYOFF,
  SEASON,
  STAR,
  seedDb,
  UPCOMING1,
  UPCOMING2,
} from "./fixtures/seed.ts";

let app: ReturnType<typeof createApp>;
const get = async (path: string) => {
  const res = await app.request(path);
  return { status: res.status, body: (await res.json()) as any };
};

beforeAll(() => {
  app = createApp(openDb(seedDb()));
});

describe("meta + search", () => {
  it("lists seasons newest first and the active model", async () => {
    const { body } = await get("/api/meta");
    expect(body.seasons[0].season).toBe(SEASON);
    expect(body.model).toBe("xfg-test");
    expect(body.lastRefresh).toBe("2026-12-17T00:00:00+00:00");
  });

  it("finds players without typing accents", async () => {
    const { body } = await get("/api/players/search?q=doncic");
    expect(body.map((p: any) => p.name)).toEqual(["Luka Dončić"]);
  });

  it("rejects an empty search with 400", async () => {
    expect((await get("/api/players/search?q=")).status).toBe(400);
  });
});

describe("player profile", () => {
  it("defaults to the newest season and returns stats", async () => {
    const { status, body } = await get(`/api/players/${STAR}`);
    expect(status).toBe(200);
    expect(body.season).toBe(SEASON);
    expect(body.stats.pts).toBe(33);
    expect(body.seasonsPlayed).toHaveLength(2);
  });

  it("ranks against qualified same-position peers, flipping turnovers", async () => {
    const { body } = await get(`/api/players/${STAR}`);
    const p = body.percentiles;
    // Pool: guards with >=10 GP and >=15 MPG = STAR, AVERAGE ("G-F" -> G), 3..7 = 7 players.
    // Bench Guard (5 GP) and the center are excluded.
    expect(p.group).toBe("G");
    expect(p.poolSize).toBe(7);
    expect(p.values.pts).toBe(86); // 6 of 7 below
    expect(p.values.tov).toBe(100 - 86); // highest turnovers -> low (flipped) percentile
  });

  it("returns 404 for an unknown player and 400 for a bad season", async () => {
    expect((await get("/api/players/999")).status).toBe(404);
    expect((await get(`/api/players/${STAR}?season=2025`)).status).toBe(400);
  });

  it("returns games oldest first", async () => {
    const { body } = await get(`/api/players/${STAR}/games`);
    expect(body.map((g: any) => g.gameId)).toEqual([GAME1, GAME2, "0022500003"]);
  });

  it("reports on/off net rating difference", async () => {
    const { body } = await get(`/api/players/${STAR}/impact`);
    expect(body[0].netDiff).toBe(10);
    expect(body[0].teamAbbr).toBe("BOS");
  });
});

describe("shooting", () => {
  it("returns shots, zone vs league and tracking splits vs league", async () => {
    const { body } = await get(`/api/players/${STAR}/shooting`);
    expect(body.shots).toHaveLength(10);
    const zone = body.zones[0];
    expect(zone).toMatchObject({ zone: "Mid-Range", fga: 10, fgm: 5, fgPct: 0.5 });
    expect(zone.leagueFgPct).toBeCloseTo(12 / 30);
    expect(body.splits[0].leagueFgPct).toBeCloseTo(3 / 8);
  });

  it("has no tracking splits for playoffs", async () => {
    const { body } = await get(`/api/players/${STAR}/shooting?seasonType=Playoffs`);
    expect(body.splits).toEqual([]);
  });
});

describe("player vs model (league-adjusted, MODEL_CARD.md)", () => {
  it("shows a league-average shooter as 0", async () => {
    const { body } = await get(`/api/model/${AVERAGE}`);
    expect(body.overall.rawGapPts).toBe(-10); // 40% made vs 50% expected
    expect(body.overall.leagueGapPts).toBe(-10);
    expect(body.overall.adjustedPts).toBe(0);
  });

  it("shows a better shooter as positive and a worse one as negative", async () => {
    expect((await get(`/api/model/${STAR}`)).body.overall.adjustedPts).toBe(10);
    expect((await get(`/api/model/${CENTER}`)).body.overall.adjustedPts).toBe(-10);
  });

  it("gives a 95% interval from shot-result chance", async () => {
    const { body } = await get(`/api/model/${STAR}`);
    // 1.96 * sqrt(10 * 0.25) / 10 = 0.31 -> +/- 31 points around +10
    expect(body.overall.ci95Pts).toEqual([-21, 41]);
    expect(body.zones[0]).toMatchObject({ zone: "Mid-Range", adjustedPts: 10 });
    expect(body.model.version).toBe("xfg-test");
  });

  it("returns 503 when no model is active", async () => {
    const noModel = createApp(openDb(seedDb({ withModel: false })));
    expect((await noModel.request(`/api/model/${STAR}`)).status).toBe(503);
  });
});

describe("compare", () => {
  it("returns each player's profile", async () => {
    const { status, body } = await get(`/api/compare?ids=${STAR},${CENTER}`);
    expect(status).toBe(200);
    expect(body.players.map((p: any) => p.player.playerId)).toEqual([STAR, CENTER]);
  });

  it("needs 2-3 ids and reports missing players", async () => {
    expect((await get(`/api/compare?ids=${STAR}`)).status).toBe(400);
    expect((await get(`/api/compare?ids=${STAR},999`)).status).toBe(404);
  });
});

describe("leaders", () => {
  it("ranks qualified players only, best first", async () => {
    const { status, body } = await get("/api/leaders?stat=pts&limit=3");
    expect(status).toBe(200);
    expect(body).toMatchObject({ season: SEASON, seasonType: "Regular Season", stat: "pts" });
    // STAR 33, CENTER 20, Guard 7 = 17; Bench Guard (5 GP) is not qualified.
    expect(body.players.map((p: any) => [p.playerId, p.value])).toEqual([
      [STAR, 33],
      [CENTER, 20],
      [7, 17],
    ]);
    expect(body.players[0]).toMatchObject({ name: "Luka Dončić", teamAbbr: "BOS", gp: 60 });
  });

  it("defaults to points and rejects unknown stats", async () => {
    expect((await get("/api/leaders")).body.stat).toBe("pts");
    expect((await get("/api/leaders?stat=fouls")).status).toBe(400);
  });
});

describe("games", () => {
  it("lists the newest complete game date with scores summed from box scores", async () => {
    const { status, body } = await get("/api/games");
    expect(status).toBe(200);
    // 2025-11-05 has only one team downloaded, so the newest complete date is 2025-11-02.
    expect(body).toMatchObject({ date: "2025-11-02", prevDate: "2025-10-30", nextDate: null });
    expect(body.games).toHaveLength(1);
    expect(body.games[0]).toMatchObject({
      gameId: GAME2,
      home: { abbr: "BOS", name: "Boston Celtics", pts: 40, won: true },
      away: { abbr: "NYK", pts: 35, won: false },
    });
  });

  it("moves between dates and returns an empty list for a date without games", async () => {
    expect((await get("/api/games?date=2025-10-30")).body.games[0].gameId).toBe(GAME1);
    const empty = (await get("/api/games?date=2025-10-31")).body;
    expect(empty).toMatchObject({ prevDate: "2025-10-30", nextDate: "2025-11-02", games: [] });
    expect((await get("/api/games?date=31-10-2025")).status).toBe(400);
  });

  it("returns a box score per team (away first) and the game's shots", async () => {
    const { status, body } = await get(`/api/games/${GAME1}`);
    expect(status).toBe(200);
    expect(body.box.map((t: any) => [t.abbr, t.totals.pts])).toEqual([
      ["NYK", 25],
      ["BOS", 30],
    ]);
    expect(body.box[1].players[0]).toMatchObject({ playerId: STAR, name: "Luka Dončić" });
    expect(body.shots).toHaveLength(30);
  });

  it("404s an unknown game and 400s a malformed id", async () => {
    expect((await get("/api/games/0029999999")).status).toBe(404);
    expect((await get("/api/games/G1")).status).toBe(400);
  });
});

describe("schedule", () => {
  const ids = (body: any) => body.games.map((g: any) => g.gameId);

  it("lists the teams", async () => {
    const { body } = await get("/api/teams");
    expect(body.map((t: any) => t.abbr)).toEqual(["BOS", "NYK"]);
  });

  it("puts upcoming games first (soonest first), then finished games (newest first)", async () => {
    const { status, body } = await get("/api/schedule");
    expect(status).toBe(200);
    // The playoff game has no announced tip-off, so it sorts by date after the others.
    expect(ids(body)).toEqual([UPCOMING1, UPCOMING2, PLAYOFF, NO_BOX, GAME2, GAME1]);
    expect(body.total).toBe(6);
  });

  it("marks finished games without a downloaded box score", async () => {
    const { body } = await get("/api/schedule?status=final");
    const byId = Object.fromEntries(body.games.map((g: any) => [g.gameId, g]));
    expect(byId[NO_BOX]).toMatchObject({ status: "final", hasBoxScore: false });
    expect(byId[GAME1]).toMatchObject({
      hasBoxScore: true,
      home: { abbr: "BOS", name: "Boston Celtics", score: 30, wins: 3, losses: 1 },
      away: { abbr: "NYK", score: 25 },
    });
  });

  it("filters by status, dates, season type and team", async () => {
    expect(ids((await get("/api/schedule?status=upcoming")).body)).toEqual([
      UPCOMING1,
      UPCOMING2,
      PLAYOFF,
    ]);
    expect(ids((await get("/api/schedule?from=2025-11-01&to=2025-11-12")).body)).toEqual([
      UPCOMING1,
      NO_BOX,
      GAME2,
    ]);
    expect(ids((await get("/api/schedule?seasonType=Playoffs")).body)).toEqual([PLAYOFF]);
    expect((await get("/api/schedule?teams=bos,nyk")).body.total).toBe(6);
  });

  it("pages through results", async () => {
    const { body } = await get("/api/schedule?limit=2&offset=2");
    expect(ids(body)).toEqual([PLAYOFF, NO_BOX]);
    expect(body).toMatchObject({ total: 6, offset: 2 });
  });

  it("rejects unknown teams, more than 2 teams and reversed dates", async () => {
    expect((await get("/api/schedule?teams=XYZ")).status).toBe(400);
    expect((await get("/api/schedule?teams=BOS,NYK,LAL")).status).toBe(400);
    expect((await get("/api/schedule?from=2025-12-01&to=2025-11-01")).status).toBe(400);
  });

  it("returns schedule info for any game, including upcoming ones", async () => {
    const { status, body } = await get(`/api/games/${UPCOMING1}/info`);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      status: "upcoming",
      tipoffUtc: "2025-11-13T00:00:00Z",
      arena: "TD Garden",
      home: { abbr: "BOS", score: null },
    });
    expect((await get("/api/games/0029999999/info")).status).toBe(404);
  });
});

describe("game context", () => {
  it("gives each team's record and averages through a finished game, with ranks", async () => {
    const { status, body } = await get(`/api/games/${GAME1}/context`);
    expect(status).toBe(200);
    expect(body.throughGame).toBe(true);
    expect(body.home.season).toMatchObject({ games: 1, wins: 1, losses: 0, pts: 30, oppPts: 25 });
    expect(body.away.season).toMatchObject({ wins: 0, losses: 1, pts: 25, oppPts: 30 });
    // Two teams ranked; BOS scored more (rank 1) and allowed fewer (lower is better: rank 1).
    expect(body.home.ranks).toMatchObject({ pts: 1, oppPts: 1 });
    expect(body.away.ranks).toMatchObject({ pts: 2, oppPts: 2 });
    expect(body.home.teamsRanked).toBe(2);
    expect(body.home.lastGames).toEqual([]); // the game itself is not listed
  });

  it("uses only earlier games for an upcoming game, and lists recent results", async () => {
    const { body } = await get(`/api/games/${UPCOMING1}/context`);
    expect(body.throughGame).toBe(false);
    expect(body.home.season).toMatchObject({ games: 2, wins: 2, pts: 35 });
    expect(body.home.lastGames.map((g: any) => [g.gameId, g.won, g.pts, g.oppPts])).toEqual([
      [GAME2, true, 40, 35],
      [GAME1, true, 30, 25],
    ]);
    expect(body.home.lastGames[0]).toMatchObject({ oppAbbr: "NYK", home: true });
  });

  it("lists top scorers and the other games between the two teams this season", async () => {
    const { body } = await get(`/api/games/${GAME1}/context`);
    expect(body.home.topScorers.map((p: any) => p.playerId)).toEqual([STAR, CENTER, 7]);
    expect(body.away.topScorers).toEqual([]);
    expect(body.headToHead.map((g: any) => g.gameId)).toEqual([
      UPCOMING1,
      UPCOMING2,
      PLAYOFF,
      NO_BOX,
      GAME2,
    ]);
    expect((await get("/api/games/0029999999/context")).status).toBe(404);
  });
});
