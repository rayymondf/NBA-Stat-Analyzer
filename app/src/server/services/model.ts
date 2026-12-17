import { and, eq, isNotNull, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { leagueZoneTotals, shots } from "../db/schema.ts";
import type { SeasonType } from "../params.ts";
import { activeModel } from "./meta.ts";

/** Sums needed for a league-adjusted comparison. var = Σ xfg·(1−xfg). */
export type ShotSums = { n: number; made: number; expected: number; variance: number };

/**
 * League-adjusted shot-making, in percentage points (see pipeline/MODEL_CARD.md):
 *   gap      = (made − expected) / n
 *   adjusted = player gap − league gap        (same season, season type [, zone])
 *   95% CI   = adjusted ± 1.96 · sqrt(var) / n
 * The interval covers shot-result chance only (it treats each xfg as exact).
 */
export function adjustedGap(player: ShotSums, league: ShotSums) {
  if (player.n === 0 || league.n === 0) return null;
  const playerGap = (player.made - player.expected) / player.n;
  const leagueGap = (league.made - league.expected) / league.n;
  const adjusted = playerGap - leagueGap;
  const halfWidth = (1.96 * Math.sqrt(player.variance)) / player.n;
  const pts = (x: number) => Math.round(x * 1000) / 10;
  return {
    shots: player.n,
    actualFgPct: player.made / player.n,
    expectedFgPct: player.expected / player.n,
    rawGapPts: pts(playerGap),
    leagueGapPts: pts(leagueGap),
    adjustedPts: pts(adjusted),
    ci95Pts: [pts(adjusted - halfWidth), pts(adjusted + halfWidth)] as [number, number],
  };
}

const sums = {
  n: sql<number>`count(*)`,
  made: sql<number>`coalesce(sum(${shots.made}), 0)`,
  expected: sql<number>`coalesce(sum(${shots.xfg}), 0)`,
  variance: sql<number>`coalesce(sum(${shots.xfg} * (1 - ${shots.xfg})), 0)`,
};

export function createModelService(db: Db) {
  /** League sums per zone and overall, from the pipeline's league_zone_totals table. */
  const league = ([season, seasonType]: [string, SeasonType]) => {
    const rows = db
      .select()
      .from(leagueZoneTotals)
      .where(and(eq(leagueZoneTotals.season, season), eq(leagueZoneTotals.seasonType, seasonType)))
      .all();
    const toSums = (r: (typeof rows)[0]): ShotSums => ({
      n: r.scoredShots,
      made: r.scoredMade,
      expected: r.expected,
      variance: r.variance,
    });
    const overall = rows.map(toSums).reduce<ShotSums>(
      (a, b) => ({
        n: a.n + b.n,
        made: a.made + b.made,
        expected: a.expected + b.expected,
        variance: a.variance + b.variance,
      }),
      { n: 0, made: 0, expected: 0, variance: 0 },
    );
    return { overall, zones: new Map(rows.map((r) => [r.zoneBasic, toSums(r)])) };
  };

  function modelInfo() {
    const m = activeModel(db);
    if (!m) return null;
    return {
      version: m.version,
      trainedAt: m.trainedAt,
      trainRange: m.trainRange,
      testRange: m.testRange,
      nTest: m.nTest,
      brier: m.brier,
      baselineBrier: m.baselineBrier,
      auc: m.auc,
      ece: m.ece,
      calibration: JSON.parse(m.calibration) as { predicted: number; actual: number; n: number }[],
    };
  }

  function playerVsModel(playerId: number, season: string, seasonType: SeasonType) {
    const info = modelInfo();
    if (!info) return null;
    const where = and(
      eq(shots.playerId, playerId),
      eq(shots.season, season),
      eq(shots.seasonType, seasonType),
      isNotNull(shots.xfg),
    );
    const player = db.select(sums).from(shots).where(where).get() as ShotSums;
    const lg = league([season, seasonType]);
    const zones = db
      .select({ zone: shots.zoneBasic, ...sums })
      .from(shots)
      .where(where)
      .groupBy(shots.zoneBasic)
      .all()
      .map((z) => {
        const lz = lg.zones.get(z.zone);
        return { zone: z.zone, ...(lz ? adjustedGap(z, lz) : null) };
      });
    return { season, seasonType, model: info, overall: adjustedGap(player, lg.overall), zones };
  }

  return { modelInfo, playerVsModel };
}
