import { z } from "zod";

export const SEASON_TYPES = ["Regular Season", "Playoffs"] as const;
export type SeasonType = (typeof SEASON_TYPES)[number];

export const playerIdParam = z.object({ id: z.coerce.number().int().positive() });

/** season defaults to the newest season in the database (resolved in the route). */
export const seasonQuery = z.object({
  season: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "season must look like 2025-26")
    .optional(),
  seasonType: z.enum(SEASON_TYPES).default("Regular Season"),
});

export const searchQuery = z.object({
  q: z.string().trim().min(1).max(60),
  limit: z.coerce.number().int().min(1).max(25).default(10),
});

export const compareQuery = seasonQuery.extend({
  ids: z
    .string()
    .transform((s) => s.split(",").map(Number))
    .pipe(z.array(z.number().int().positive()).min(2).max(3)),
});

/** Stats the home-page leader board can rank by (all "higher is better"). */
export const LEADER_STATS = ["pts", "reb", "ast", "stl", "blk", "tsPct"] as const;
export type LeaderStat = (typeof LEADER_STATS)[number];

export const leadersQuery = seasonQuery.extend({
  stat: z.enum(LEADER_STATS).default("pts"),
  limit: z.coerce.number().int().min(1).max(25).default(10),
});

export const gamesQuery = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "date must look like 2026-12-16")
    .optional(),
});

/** NBA game ids are 10 digits, e.g. 0022600373. */
export const gameIdParam = z.object({ gameId: z.string().regex(/^\d{10}$/) });

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "dates must look like 2026-12-16");

/** /schedule filters. teams = 1 or 2 abbreviations ("LAL" or "LAL,BOS"). */
export const scheduleQuery = z.object({
  status: z.enum(["upcoming", "final", "all"]).default("all"),
  teams: z
    .string()
    .transform((s) =>
      s
        .split(",")
        .filter(Boolean)
        .map((t) => t.trim().toUpperCase()),
    )
    .pipe(z.array(z.string().regex(/^[A-Z]{2,4}$/)).max(2))
    .optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  seasonType: z.enum(SEASON_TYPES).optional(),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
