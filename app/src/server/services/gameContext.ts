import { and, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { playerGames, playerSeasons, players, schedule as scheduleTable } from "../db/schema.ts";
import type { SeasonType } from "../params.ts";
import { memoByRefresh } from "./meta.ts";
import type { createScheduleService, ScheduledGame } from "./schedule.ts";

/** Team stats per game that the game pages compare and average. */
export const TEAM_STATS = [
  "pts",
  "reb",
  "ast",
  "stl",
  "blk",
  "tov",
  "fgm",
  "fga",
  "fg3m",
  "fg3a",
  "ftm",
  "fta",
] as const;
type StatKey = (typeof TEAM_STATS)[number];
type TeamGame = Record<StatKey, number> & {
  gameId: string;
  date: string;
  teamId: number;
  oppId: number;
  oppPts: number;
};

/** Season averages for one team; percentages from season totals. */
export type TeamAverages = {
  games: number;
  wins: number;
  losses: number;
  pts: number;
  oppPts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgPct: number | null;
  fg3Pct: number | null;
  ftPct: number | null;
};
const AVG_KEYS = [
  "pts",
  "oppPts",
  "reb",
  "ast",
  "stl",
  "blk",
  "tov",
  "fgPct",
  "fg3Pct",
  "ftPct",
] as const;
/** For these a lower number is better, so rank 1 = lowest. */
const LOWER_IS_BETTER = new Set(["oppPts", "tov"]);

export function averages(games: TeamGame[]): TeamAverages | null {
  if (!games.length) return null;
  const sum = (k: StatKey | "oppPts") => games.reduce((s, g) => s + g[k], 0);
  const per = (k: StatKey | "oppPts") => Math.round((sum(k) / games.length) * 10) / 10;
  const ratio = (m: StatKey, a: StatKey) => (sum(a) ? sum(m) / sum(a) : null);
  const wins = games.filter((g) => g.pts > g.oppPts).length;
  return {
    games: games.length,
    wins,
    losses: games.length - wins,
    pts: per("pts"),
    oppPts: per("oppPts"),
    reb: per("reb"),
    ast: per("ast"),
    stl: per("stl"),
    blk: per("blk"),
    tov: per("tov"),
    fgPct: ratio("fgm", "fga"),
    fg3Pct: ratio("fg3m", "fg3a"),
    ftPct: ratio("ftm", "fta"),
  };
}

/** Rank (1 = best) of each team's averages among all teams; ties share the better rank. */
export function rankAll(all: Map<number, TeamAverages>) {
  const ranks = new Map<number, Partial<Record<(typeof AVG_KEYS)[number], number>>>();
  for (const key of AVG_KEYS) {
    const values = [...all].map(([id, a]) => [id, a[key]] as const).filter(([, v]) => v !== null);
    for (const [id, v] of values) {
      const better = values.filter(([, o]) =>
        LOWER_IS_BETTER.has(key) ? (o as number) < (v as number) : (o as number) > (v as number),
      ).length;
      ranks.set(id, { ...ranks.get(id), [key]: better + 1 });
    }
  }
  return ranks;
}

export function createGameContextService(
  db: Db,
  schedule: ReturnType<typeof createScheduleService>,
) {
  /** Per-team box totals for every game of one season and season type (memoized per refresh). */
  const teamGames = memoByRefresh(db, ([season, seasonType]: [string, SeasonType]) => {
    const rows = db
      .select({
        gameId: playerGames.gameId,
        date: sql<string>`min(${playerGames.gameDate})`,
        teamId: playerGames.teamId,
        ...Object.fromEntries(TEAM_STATS.map((k) => [k, sql<number>`sum(${playerGames[k]})`])),
      })
      .from(playerGames)
      .where(and(eq(playerGames.season, season), eq(playerGames.seasonType, seasonType)))
      .groupBy(playerGames.gameId, playerGames.teamId)
      .all() as unknown as Omit<TeamGame, "oppId" | "oppPts">[];
    const byGame = new Map<string, typeof rows>();
    for (const r of rows) byGame.set(r.gameId, [...(byGame.get(r.gameId) ?? []), r]);
    const out: TeamGame[] = [];
    for (const sides of byGame.values()) {
      if (sides.length !== 2) continue;
      const [a, b] = sides as [(typeof rows)[0], (typeof rows)[0]];
      out.push({ ...a, oppId: b.teamId, oppPts: b.pts }, { ...b, oppId: a.teamId, oppPts: a.pts });
    }
    return out.sort((x, y) => x.date.localeCompare(y.date) || x.gameId.localeCompare(y.gameId));
  });

  /**
   * Everything around one game: for each team, season record and averages up to the game
   * (including it if it is final), league ranks, last 5 results, top scorers; and the
   * other games between the two teams this season.
   */
  function context(gameId: string) {
    const game = schedule.byId(gameId);
    if (!game) return null;
    const seasonType = game.seasonType as SeasonType;
    const all = teamGames([game.season, seasonType]);
    // Final game: stats through this game. Upcoming: everything played before it.
    const upTo = all.filter((g) =>
      game.status === "final" ? g.date <= game.date : g.date < game.date,
    );
    const byTeam = new Map<number, TeamGame[]>();
    for (const g of upTo) byTeam.set(g.teamId, [...(byTeam.get(g.teamId) ?? []), g]);
    const avgAll = new Map(
      [...byTeam].flatMap(([id, games]) => {
        const a = averages(games);
        return a ? [[id, a] as const] : [];
      }),
    );
    const ranks = rankAll(avgAll);

    // Records from official final scores, so games whose box score is not downloaded
    // yet still count (averages need box scores and use only those games).
    const finals = db
      .select({
        date: scheduleTable.gameDate,
        homeId: scheduleTable.homeTeamId,
        awayId: scheduleTable.awayTeamId,
        homeScore: scheduleTable.homeScore,
        awayScore: scheduleTable.awayScore,
      })
      .from(scheduleTable)
      .where(
        and(
          eq(scheduleTable.season, game.season),
          eq(scheduleTable.seasonType, seasonType),
          eq(scheduleTable.status, 3),
          game.status === "final"
            ? lte(scheduleTable.gameDate, game.date)
            : lt(scheduleTable.gameDate, game.date),
        ),
      )
      .all();
    const recordOf = (teamId: number) => {
      let wins = 0;
      let losses = 0;
      for (const f of finals) {
        if (f.homeScore === null || f.awayScore === null) continue;
        if (f.homeId !== teamId && f.awayId !== teamId) continue;
        const mine = f.homeId === teamId ? f.homeScore : f.awayScore;
        const theirs = f.homeId === teamId ? f.awayScore : f.homeScore;
        if (mine > theirs) wins++;
        else losses++;
      }
      return { wins, losses };
    };

    const lineup = (teamId: number) => {
      const games = byTeam.get(teamId) ?? [];
      return {
        teamId,
        season: (() => {
          const a = avgAll.get(teamId);
          return a ? { ...a, ...recordOf(teamId) } : null;
        })(),
        ranks: ranks.get(teamId) ?? {},
        teamsRanked: avgAll.size,
        lastGames: games
          .filter((g) => g.gameId !== gameId)
          .slice(-5)
          .reverse()
          .map((g) => {
            const s = schedule.byId(g.gameId);
            const opp = s ? (s.home.teamId === g.oppId ? s.home : s.away) : null;
            return {
              gameId: g.gameId,
              date: g.date,
              oppAbbr: opp?.abbr ?? String(g.oppId),
              home: s ? s.home.teamId === teamId : null,
              pts: g.pts,
              oppPts: g.oppPts,
              won: g.pts > g.oppPts,
            };
          }),
        topScorers: topScorers(teamId, game.season, seasonType),
      };
    };

    const headToHead = schedule
      .list({
        status: "all",
        teamIds: [game.home.teamId, game.away.teamId],
        offset: 0,
        limit: 20,
      })
      .games.filter((g: ScheduledGame) => g.season === game.season && g.gameId !== gameId);

    return {
      gameId,
      season: game.season,
      seasonType,
      throughGame: game.status === "final",
      away: lineup(game.away.teamId),
      home: lineup(game.home.teamId),
      headToHead,
    };
  }

  /** The team's top 3 scorers this season (at least 5 games), from season averages. */
  function topScorers(teamId: number, season: string, seasonType: SeasonType) {
    return db
      .select({
        playerId: playerSeasons.playerId,
        name: players.name,
        gp: playerSeasons.gp,
        pts: playerSeasons.pts,
        reb: playerSeasons.reb,
        ast: playerSeasons.ast,
      })
      .from(playerSeasons)
      .innerJoin(players, eq(players.playerId, playerSeasons.playerId))
      .where(
        and(
          eq(playerSeasons.teamId, teamId),
          eq(playerSeasons.season, season),
          eq(playerSeasons.seasonType, seasonType),
          gte(playerSeasons.gp, 5),
        ),
      )
      .orderBy(desc(playerSeasons.pts))
      .limit(3)
      .all();
  }

  return { context };
}
