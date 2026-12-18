import type { Db } from "../db/client.ts";
import { playerGames, schedule, teams } from "../db/schema.ts";
import { memoByRefresh } from "./meta.ts";

export type ScheduleSide = {
  teamId: number;
  abbr: string;
  name: string;
  score: number | null;
  wins: number | null;
  losses: number | null;
};
export type ScheduledGame = {
  gameId: string;
  date: string;
  tipoffUtc: string | null;
  status: "upcoming" | "live" | "final";
  statusText: string;
  season: string;
  seasonType: string;
  label: string;
  seriesText: string;
  arena: string | null;
  arenaCity: string | null;
  hasBoxScore: boolean;
  home: ScheduleSide;
  away: ScheduleSide;
};

export type ScheduleFilter = {
  status: "upcoming" | "final" | "all";
  teamIds: number[];
  from?: string;
  to?: string;
  seasonType?: "Regular Season" | "Playoffs";
  offset: number;
  limit: number;
};

const STATUS = { 1: "upcoming", 2: "live", 3: "final" } as const;

export function createScheduleService(db: Db) {
  const teamList = memoByRefresh(db, (_: null) =>
    db
      .select()
      .from(teams)
      .all()
      .map((t) => ({ teamId: t.teamId, abbr: t.abbr, city: t.city, name: t.name }))
      .sort((a, b) => a.city.localeCompare(b.city)),
  );

  /** Every scheduled game, built once per refresh (~3,900 rows). */
  const all = memoByRefresh(db, (_: null) => {
    const names = new Map(teamList(null).map((t) => [t.teamId, t]));
    const withBox = new Set(
      db
        .selectDistinct({ gameId: playerGames.gameId })
        .from(playerGames)
        .all()
        .map((r) => r.gameId),
    );
    const side = (
      teamId: number,
      score: number | null,
      wins: number | null,
      losses: number | null,
    ): ScheduleSide => {
      const t = names.get(teamId);
      return {
        teamId,
        abbr: t?.abbr ?? String(teamId),
        name: t ? `${t.city} ${t.name}` : String(teamId),
        score,
        wins,
        losses,
      };
    };
    const games: ScheduledGame[] = db
      .select()
      .from(schedule)
      .all()
      .map((g) => ({
        gameId: g.gameId,
        date: g.gameDate,
        tipoffUtc: g.tipoffUtc,
        status: STATUS[g.status as 1 | 2 | 3] ?? "upcoming",
        statusText: g.statusText,
        season: g.season,
        seasonType: g.seasonType,
        label: g.label ?? "",
        seriesText: g.seriesText ?? "",
        arena: g.arena,
        arenaCity: g.arenaCity,
        hasBoxScore: withBox.has(g.gameId),
        home: side(g.homeTeamId, g.homeScore, g.homeWins, g.homeLosses),
        away: side(g.awayTeamId, g.awayScore, g.awayWins, g.awayLosses),
      }));
    const byId = new Map(games.map((g) => [g.gameId, g]));
    return { games, byId };
  });

  /**
   * Filtered list. One team: that team's games; two teams: games between them.
   * Upcoming (and live) games come soonest first; finished games newest first.
   */
  function list(f: ScheduleFilter) {
    const plays = (g: ScheduledGame, id: number) => g.home.teamId === id || g.away.teamId === id;
    const keep = (g: ScheduledGame) =>
      (f.status === "all" ||
        (f.status === "final" ? g.status === "final" : g.status !== "final")) &&
      f.teamIds.every((id) => plays(g, id)) &&
      (!f.from || g.date >= f.from) &&
      (!f.to || g.date <= f.to) &&
      (!f.seasonType || g.seasonType === f.seasonType);
    const key = (g: ScheduledGame) => g.tipoffUtc ?? `${g.date}T99`;
    const matches = all(null).games.filter(keep);
    const upcoming = matches
      .filter((g) => g.status !== "final")
      .sort((a, b) => key(a).localeCompare(key(b)));
    const finished = matches
      .filter((g) => g.status === "final")
      .sort((a, b) => b.date.localeCompare(a.date) || key(b).localeCompare(key(a)));
    const ordered = [...upcoming, ...finished];
    return {
      total: ordered.length,
      offset: f.offset,
      games: ordered.slice(f.offset, f.offset + f.limit),
    };
  }

  return {
    teams: () => teamList(null),
    list,
    byId: (id: string) => all(null).byId.get(id) ?? null,
  };
}
