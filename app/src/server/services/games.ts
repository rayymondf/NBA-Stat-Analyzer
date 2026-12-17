import { asc, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { playerGames, players, shots, teams } from "../db/schema.ts";
import { memoByRefresh } from "./meta.ts";

/**
 * Games are rebuilt from player box scores (player_games): a team's score is the
 * sum of its players' points. Checked on the real data (2026-12-17): every game
 * has exactly 2 teams and the summed points agree with W/L in every game.
 */
export type GameSide = { teamId: number; abbr: string; name: string; pts: number; won: boolean };
export type GameSummary = {
  gameId: string;
  date: string;
  season: string;
  seasonType: string;
  home: GameSide;
  away: GameSide;
};

/** "DAL @ BKN" is the away team's row; "BKN vs. DAL" is the home team's row. */
export function isAwayMatchup(matchup: string): boolean {
  return matchup.includes(" @ ");
}

const BOX_TOTALS = [
  "pts",
  "reb",
  "oreb",
  "dreb",
  "ast",
  "stl",
  "blk",
  "tov",
  "pf",
  "fgm",
  "fga",
  "fg3m",
  "fg3a",
  "ftm",
  "fta",
] as const;

export function createGameService(db: Db) {
  /** Every complete game (2 teams), newest first, plus the sorted list of game dates. */
  const index = memoByRefresh(db, (_: null) => {
    const teamNames = new Map(
      db
        .select()
        .from(teams)
        .all()
        .map((t) => [t.teamId, t]),
    );
    const rows = db
      .select({
        gameId: playerGames.gameId,
        teamId: playerGames.teamId,
        date: sql<string>`min(${playerGames.gameDate})`,
        season: sql<string>`min(${playerGames.season})`,
        seasonType: sql<string>`min(${playerGames.seasonType})`,
        matchup: sql<string>`min(${playerGames.matchup})`,
        wl: sql<string | null>`max(${playerGames.wl})`,
        pts: sql<number>`sum(${playerGames.pts})`,
      })
      .from(playerGames)
      .groupBy(playerGames.gameId, playerGames.teamId)
      .all();
    const byGame = new Map<string, typeof rows>();
    for (const r of rows) byGame.set(r.gameId, [...(byGame.get(r.gameId) ?? []), r]);

    const games: GameSummary[] = [];
    for (const [gameId, sides] of byGame) {
      if (sides.length !== 2) continue; // incomplete download: leave it out of lists
      const away = sides.find((s) => isAwayMatchup(s.matchup));
      const home = sides.find((s) => s !== away);
      if (!away || !home) continue;
      const side = (s: (typeof sides)[0], other: (typeof sides)[0]): GameSide => {
        const t = teamNames.get(s.teamId);
        return {
          teamId: s.teamId,
          abbr: t?.abbr ?? String(s.teamId),
          name: t ? `${t.city} ${t.name}` : String(s.teamId),
          pts: s.pts,
          won: s.wl ? s.wl === "W" : s.pts > other.pts,
        };
      };
      games.push({
        gameId,
        date: home.date,
        season: home.season,
        seasonType: home.seasonType,
        home: side(home, away),
        away: side(away, home),
      });
    }
    games.sort((a, b) => b.date.localeCompare(a.date) || b.gameId.localeCompare(a.gameId));
    const dates = [...new Set(games.map((g) => g.date))].sort();
    return { games, dates, byId: new Map(games.map((g) => [g.gameId, g])) };
  });

  /** Games on one date (default: the newest date), with the nearest earlier/later game dates. */
  function onDate(date: string | undefined) {
    const { games, dates } = index(null);
    const day = date ?? dates[dates.length - 1] ?? null;
    if (!day) return { date: null, prevDate: null, nextDate: null, games: [] };
    return {
      date: day,
      prevDate: dates.filter((d) => d < day).at(-1) ?? null,
      nextDate: dates.find((d) => d > day) ?? null,
      games: games.filter((g) => g.date === day),
    };
  }

  function detail(gameId: string) {
    const summary = index(null).byId.get(gameId);
    if (!summary) return null;
    const lines = db
      .select({
        playerId: playerGames.playerId,
        name: players.name,
        teamId: playerGames.teamId,
        min: playerGames.min,
        pts: playerGames.pts,
        reb: playerGames.reb,
        oreb: playerGames.oreb,
        dreb: playerGames.dreb,
        ast: playerGames.ast,
        stl: playerGames.stl,
        blk: playerGames.blk,
        tov: playerGames.tov,
        pf: playerGames.pf,
        fgm: playerGames.fgm,
        fga: playerGames.fga,
        fg3m: playerGames.fg3m,
        fg3a: playerGames.fg3a,
        ftm: playerGames.ftm,
        fta: playerGames.fta,
        plusMinus: playerGames.plusMinus,
      })
      .from(playerGames)
      .leftJoin(players, eq(players.playerId, playerGames.playerId))
      .where(eq(playerGames.gameId, gameId))
      .all()
      .map((l) => ({ ...l, name: l.name ?? `Player ${l.playerId}` }))
      .sort((a, b) => b.min - a.min);

    const box = [summary.away, summary.home].map((side) => {
      const own = lines.filter((l) => l.teamId === side.teamId);
      const totals = Object.fromEntries(
        BOX_TOTALS.map((k) => [k, own.reduce((sum, l) => sum + l[k], 0)]),
      ) as Record<(typeof BOX_TOTALS)[number], number>;
      return { teamId: side.teamId, abbr: side.abbr, players: own, totals };
    });

    const shotList = db
      .select({
        teamId: shots.teamId,
        playerId: shots.playerId,
        locX: shots.locX,
        locY: shots.locY,
        made: shots.made,
      })
      .from(shots)
      .where(eq(shots.gameId, gameId))
      .orderBy(asc(shots.eventId))
      .all();

    return { ...summary, box, shots: shotList };
  }

  return { onDate, detail };
}
