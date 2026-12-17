import { desc, eq, sql } from "drizzle-orm";
import type { Db } from "../db/client.ts";
import { modelInfo, playerSeasons, refreshLog } from "../db/schema.ts";

/** Newest refresh timestamp; used as a cache key so caches reset after a refresh. */
export function lastRefresh(db: Db): string | null {
  const row = db
    .select({ at: sql<string | null>`max(${refreshLog.fetchedAt})` })
    .from(refreshLog)
    .get();
  return row?.at ?? null;
}

export function seasons(db: Db) {
  return db
    .selectDistinct({ season: playerSeasons.season, seasonType: playerSeasons.seasonType })
    .from(playerSeasons)
    .orderBy(desc(playerSeasons.season), playerSeasons.seasonType)
    .all();
}

export function latestSeason(db: Db): string | null {
  return seasons(db)[0]?.season ?? null;
}

export function activeModel(db: Db) {
  return db.select().from(modelInfo).where(eq(modelInfo.isActive, 1)).get() ?? null;
}

/** Tiny memo that recomputes whenever the database has been refreshed. */
export function memoByRefresh<K, V>(db: Db, compute: (key: K) => V): (key: K) => V {
  let stamp: string | null | undefined;
  const cache = new Map<string, V>();
  return (key: K) => {
    const now = lastRefresh(db);
    if (now !== stamp) {
      cache.clear();
      stamp = now;
    }
    const k = JSON.stringify(key);
    if (!cache.has(k)) cache.set(k, compute(key));
    return cache.get(k) as V;
  };
}
