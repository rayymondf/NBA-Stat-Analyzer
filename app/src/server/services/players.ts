import { and, asc, eq, getTableColumns } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { onOff, playerGames, playerSeasons, players, teams } from "../db/schema.ts";
import type { LeaderStat, SeasonType } from "../params.ts";
import { memoByRefresh } from "./meta.ts";

/** Lowercase, accents removed: "Dončić" -> "doncic". */
export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

// ---- percentiles (same rule as the old backend's services/percentiles.py) ----

export const MIN_GP = 10;
export const MIN_MPG = 15;

/** Stats where a lower number is better; their percentile is flipped so high = good. */
const LOWER_IS_BETTER = new Set(["tov", "pf", "tovPct", "defRating"]);

export const PERCENTILE_STATS = [
  "pts",
  "reb",
  "ast",
  "stl",
  "blk",
  "tov",
  "fgPct",
  "fg3Pct",
  "ftPct",
  "tsPct",
  "efgPct",
  "usgPct",
  "astPct",
  "rebPct",
  "netRating",
  "defRating",
] as const;
export type PercentileStat = (typeof PERCENTILE_STATS)[number];

type SeasonRow = typeof playerSeasons.$inferSelect;

/** "G-F" -> "G"; unknown -> "F" (old backend default). */
export function positionGroup(position: string | null | undefined): "G" | "F" | "C" {
  const first = position?.trim()[0]?.toUpperCase();
  return first === "G" || first === "C" ? first : "F";
}

/** Share of the pool strictly below `value`, 0-100. Pool smaller than 5 -> null. */
export function percentileOf(pool: number[], value: number, invert = false): number | null {
  if (pool.length < 5) return null;
  const below = pool.filter((v) => v < value).length;
  const pct = (below / pool.length) * 100;
  return Math.round(invert ? 100 - pct : pct);
}

export function createPlayerService(db: Db) {
  const allPlayers = memoByRefresh(db, (_: null) =>
    db
      .select({
        playerId: players.playerId,
        name: players.name,
        teamAbbr: teams.abbr,
        position: players.position,
        isActive: players.isActive,
      })
      .from(players)
      .leftJoin(teams, eq(teams.teamId, players.teamId))
      .all()
      .map((p) => ({ ...p, key: normalizeName(p.name) })),
  );

  /** Qualified season lines with position group, per (season, seasonType). */
  const pool = memoByRefresh(db, ([season, seasonType]: [string, SeasonType]) =>
    db
      .select({ ...getTableColumns(playerSeasons), position: players.position })
      .from(playerSeasons)
      .innerJoin(players, eq(players.playerId, playerSeasons.playerId))
      .where(and(eq(playerSeasons.season, season), eq(playerSeasons.seasonType, seasonType)))
      .all()
      .filter((r) => r.gp >= MIN_GP && r.min >= MIN_MPG)
      .map((r) => ({ ...r, group: positionGroup(r.position) })),
  );

  const teamAbbr = memoByRefresh(
    db,
    (_: null) =>
      new Map(
        db
          .select()
          .from(teams)
          .all()
          .map((t) => [t.teamId, t.abbr]),
      ),
  );

  /** Top qualified players (same >=10 GP, >=15 MPG rule as percentiles) for one stat. */
  function leaders(season: string, seasonType: SeasonType, stat: LeaderStat, limit: number) {
    const names = new Map(allPlayers(null).map((p) => [p.playerId, p.name]));
    const abbr = teamAbbr(null);
    return pool([season, seasonType])
      .filter((r) => r[stat] !== null)
      .sort((a, b) => (b[stat] ?? 0) - (a[stat] ?? 0) || b.gp - a.gp)
      .slice(0, limit)
      .map((r) => ({
        playerId: r.playerId,
        name: names.get(r.playerId) ?? `Player ${r.playerId}`,
        teamAbbr: abbr.get(r.teamId) ?? null,
        gp: r.gp,
        value: r[stat] as number,
      }));
  }

  function search(q: string, limit: number) {
    const needle = normalizeName(q);
    return allPlayers(null)
      .filter((p) => p.key.includes(needle))
      .sort(
        (a, b) =>
          Number(b.key.startsWith(needle)) - Number(a.key.startsWith(needle)) ||
          b.isActive - a.isActive ||
          a.name.localeCompare(b.name),
      )
      .slice(0, limit)
      .map(({ key: _key, ...p }) => p);
  }

  function seasonLine(playerId: number, season: string, seasonType: SeasonType) {
    return (
      db
        .select()
        .from(playerSeasons)
        .where(
          and(
            eq(playerSeasons.playerId, playerId),
            eq(playerSeasons.season, season),
            eq(playerSeasons.seasonType, seasonType),
          ),
        )
        .get() ?? null
    );
  }

  function percentiles(line: SeasonRow, position: string | null) {
    const group = positionGroup(position);
    const peers = pool([line.season, line.seasonType as SeasonType]).filter(
      (r) => r.group === group,
    );
    const out: Partial<Record<PercentileStat, number | null>> = {};
    for (const stat of PERCENTILE_STATS) {
      const value = line[stat];
      const values = peers.map((r) => r[stat]).filter((v): v is number => v !== null);
      out[stat] = value === null ? null : percentileOf(values, value, LOWER_IS_BETTER.has(stat));
    }
    return {
      group,
      poolSize: peers.length,
      qualified: line.gp >= MIN_GP && line.min >= MIN_MPG,
      values: out,
    };
  }

  function profile(playerId: number, season: string, seasonType: SeasonType) {
    const bio =
      db
        .select({ ...getTableColumns(players), teamAbbr: teams.abbr, teamName: teams.name })
        .from(players)
        .leftJoin(teams, eq(teams.teamId, players.teamId))
        .where(eq(players.playerId, playerId))
        .get() ?? null;
    if (!bio) return null;
    const line = seasonLine(playerId, season, seasonType);
    const seasonsPlayed = db
      .selectDistinct({ season: playerSeasons.season, seasonType: playerSeasons.seasonType })
      .from(playerSeasons)
      .where(eq(playerSeasons.playerId, playerId))
      .all();
    return {
      player: bio,
      season,
      seasonType,
      seasonsPlayed,
      stats: line,
      percentiles: line ? percentiles(line, bio.position) : null,
    };
  }

  function gameLog(playerId: number, season: string, seasonType: SeasonType) {
    return db
      .select()
      .from(playerGames)
      .where(
        and(
          eq(playerGames.playerId, playerId),
          eq(playerGames.season, season),
          eq(playerGames.seasonType, seasonType),
        ),
      )
      .orderBy(asc(playerGames.gameDate))
      .all();
  }

  function impact(playerId: number, season: string) {
    const rows = db
      .select()
      .from(onOff)
      .where(and(eq(onOff.playerId, playerId), eq(onOff.season, season)))
      .all();
    // A traded player has rows for each team; report each team separately.
    const byTeam = new Map<
      number,
      { teamId: number; on?: (typeof rows)[0]; off?: (typeof rows)[0] }
    >();
    for (const r of rows) {
      const entry = byTeam.get(r.teamId) ?? { teamId: r.teamId };
      if (r.courtStatus === "On") entry.on = r;
      else entry.off = r;
      byTeam.set(r.teamId, entry);
    }
    const abbr = teamAbbr(null);
    return [...byTeam.values()].map(({ teamId, on, off }) => ({
      teamId,
      teamAbbr: abbr.get(teamId) ?? null,
      on: on ?? null,
      off: off ?? null,
      netDiff:
        on?.netRating != null && off?.netRating != null ? on.netRating - off.netRating : null,
    }));
  }

  return { search, leaders, profile, seasonLine, percentiles, gameLog, impact };
}
