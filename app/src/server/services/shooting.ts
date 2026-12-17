import { and, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { leagueZoneTotals, shotSplits, shots } from "../db/schema.ts";
import type { SeasonType } from "../params.ts";
import { memoByRefresh } from "./meta.ts";

type Totals = { fga: number; fgm: number };
const pct = (t: Totals) => (t.fga > 0 ? t.fgm / t.fga : null);

export function createShootingService(db: Db) {
  /** League attempts/makes per zone, precomputed by the pipeline (league_zone_totals). */
  const leagueZones = ([season, seasonType]: [string, SeasonType]) =>
    new Map(
      db
        .select({
          zone: leagueZoneTotals.zoneBasic,
          fga: leagueZoneTotals.shots,
          fgm: leagueZoneTotals.made,
        })
        .from(leagueZoneTotals)
        .where(
          and(eq(leagueZoneTotals.season, season), eq(leagueZoneTotals.seasonType, seasonType)),
        )
        .all()
        .map((r) => [r.zone, r]),
    );

  const leagueSplits = memoByRefresh(db, (season: string) => {
    const rows = db
      .select({
        split: shotSplits.split,
        bucket: shotSplits.bucket,
        fga: sql<number>`sum(${shotSplits.fga})`,
        fgm: sql<number>`sum(${shotSplits.fgm})`,
      })
      .from(shotSplits)
      .where(eq(shotSplits.season, season))
      .groupBy(shotSplits.split, shotSplits.bucket)
      .all();
    return new Map(rows.map((r) => [`${r.split}|${r.bucket}`, r]));
  });

  function shooting(playerId: number, season: string, seasonType: SeasonType) {
    const list = db
      .select({
        gameId: shots.gameId,
        gameDate: shots.gameDate,
        locX: shots.locX,
        locY: shots.locY,
        distance: shots.distance,
        made: shots.made,
        zone: shots.zoneBasic,
        shotType: shots.shotType,
        actionType: shots.actionType,
        xfg: shots.xfg,
      })
      .from(shots)
      .where(
        and(
          eq(shots.playerId, playerId),
          eq(shots.season, season),
          eq(shots.seasonType, seasonType),
        ),
      )
      .all();

    const league = leagueZones([season, seasonType]);
    const byZone = new Map<string, Totals>();
    for (const s of list) {
      const t = byZone.get(s.zone) ?? { fga: 0, fgm: 0 };
      t.fga += 1;
      t.fgm += s.made;
      byZone.set(s.zone, t);
    }
    const zones = [...byZone.entries()].map(([zone, t]) => {
      const lg = league.get(zone);
      return {
        zone,
        fga: t.fga,
        fgm: t.fgm,
        fgPct: pct(t),
        leagueFgPct: lg ? pct(lg) : null,
        share: list.length ? t.fga / list.length : 0,
      };
    });

    // Tracking splits exist for the regular season only.
    const splitRows =
      seasonType === "Regular Season"
        ? db
            .select()
            .from(shotSplits)
            .where(and(eq(shotSplits.playerId, playerId), eq(shotSplits.season, season)))
            .all()
        : [];
    const lgSplits = leagueSplits(season);
    const splits = splitRows.map((r) => {
      const lg = lgSplits.get(`${r.split}|${r.bucket}`);
      return {
        split: r.split,
        bucket: r.bucket,
        fga: r.fga,
        fgm: r.fgm,
        fgPct: r.fgPct,
        efgPct: r.efgPct,
        freq: r.fgaFreq,
        leagueFgPct: lg ? pct(lg) : null,
      };
    });

    return { season, seasonType, shots: list, zones, splits };
  }

  return { shooting };
}
