/**
 * Every API call the web app makes, as TanStack Query options. Screens import
 * from here only, so request shapes and caching live in one place.
 */
import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { DetailedError, type InferResponseType, parseResponse } from "hono/client";
import { api } from "./api.ts";
import type { SeasonType } from "./format.ts";

export type LeaderStat = "pts" | "reb" | "ast" | "stl" | "blk" | "tsPct";
export type SeasonFilter = { season?: string; seasonType: SeasonType };

/** Typed JSON body of a successful response; API errors ({ error }) become Errors with that message. */
const read: typeof parseResponse = async (res) => {
  try {
    return await parseResponse(res);
  } catch (e) {
    const message = e instanceof DetailedError ? e.detail?.data?.error : undefined;
    throw typeof message === "string" ? new Error(message) : e;
  }
};

const seasonQuery = (f: SeasonFilter) =>
  f.season ? { season: f.season, seasonType: f.seasonType } : { seasonType: f.seasonType };

export const metaQuery = () =>
  queryOptions({
    queryKey: ["meta"],
    queryFn: async () => read(api.meta.$get()),
  });

export const searchQuery = (q: string) =>
  queryOptions({
    queryKey: ["search", q],
    queryFn: async () => read(api.players.search.$get({ query: { q, limit: "12" } })),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });

export const leadersQuery = (stat: LeaderStat, f: SeasonFilter) =>
  queryOptions({
    queryKey: ["leaders", stat, f],
    queryFn: async () =>
      read(api.leaders.$get({ query: { ...seasonQuery(f), stat, limit: "10" } })),
    placeholderData: keepPreviousData,
  });

const id = (playerId: number) => ({ id: String(playerId) });

export const profileQuery = (playerId: number, f: SeasonFilter) =>
  queryOptions({
    queryKey: ["profile", playerId, f],
    queryFn: async () =>
      read(api.players[":id"].$get({ param: id(playerId), query: seasonQuery(f) })),
    placeholderData: keepPreviousData,
  });

export const gamesQuery = (playerId: number, f: SeasonFilter) =>
  queryOptions({
    queryKey: ["games", playerId, f],
    queryFn: async () =>
      read(api.players[":id"].games.$get({ param: id(playerId), query: seasonQuery(f) })),
  });

export const shootingQuery = (playerId: number, f: SeasonFilter) =>
  queryOptions({
    queryKey: ["shooting", playerId, f],
    queryFn: async () =>
      read(api.players[":id"].shooting.$get({ param: id(playerId), query: seasonQuery(f) })),
  });

export const impactQuery = (playerId: number, season: string | undefined) =>
  queryOptions({
    queryKey: ["impact", playerId, season],
    queryFn: async () =>
      read(
        api.players[":id"].impact.$get({
          param: id(playerId),
          query: season ? { season } : {},
        }),
      ),
  });

/** Successful response body types, for components that receive data as props. */
export type Profile = InferResponseType<(typeof api.players)[":id"]["$get"], 200>;
export type Shooting = InferResponseType<(typeof api.players)[":id"]["shooting"]["$get"], 200>;
export type Game = InferResponseType<(typeof api.players)[":id"]["games"]["$get"], 200>[number];

export const modelQuery = (playerId: number, f: SeasonFilter) =>
  queryOptions({
    queryKey: ["model", playerId, f],
    queryFn: async () =>
      read(api.model[":id"].$get({ param: id(playerId), query: seasonQuery(f) })),
    placeholderData: keepPreviousData,
  });
export type ModelResult = InferResponseType<(typeof api.model)[":id"]["$get"], 200>;

export const teamsQuery = () =>
  queryOptions({
    queryKey: ["teams"],
    queryFn: async () => read(api.teams.$get()),
    staleTime: Number.POSITIVE_INFINITY,
  });
export type Team = InferResponseType<typeof api.teams.$get, 200>[number];

export type ScheduleFilter = {
  status: "upcoming" | "final";
  teams?: string;
  from?: string;
  to?: string;
  seasonType?: SeasonType;
  limit: number;
};

export const scheduleQuery = (f: ScheduleFilter) =>
  queryOptions({
    queryKey: ["schedule", f],
    queryFn: async () =>
      read(
        api.schedule.$get({
          query: {
            status: f.status,
            limit: String(f.limit),
            ...(f.teams ? { teams: f.teams } : {}),
            ...(f.from ? { from: f.from } : {}),
            ...(f.to ? { to: f.to } : {}),
            ...(f.seasonType ? { seasonType: f.seasonType } : {}),
          },
        }),
      ),
    placeholderData: keepPreviousData,
  });
export type ScheduledGame = InferResponseType<typeof api.schedule.$get, 200>["games"][number];

export const gameInfoQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["gameInfo", gameId],
    queryFn: async () => read(api.games[":gameId"].info.$get({ param: { gameId } })),
  });

export type GameInfo = InferResponseType<(typeof api.games)[":gameId"]["info"]["$get"], 200>;

export const gameQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["game", gameId],
    queryFn: async () => read(api.games[":gameId"].$get({ param: { gameId } })),
  });
export type GameDetail = InferResponseType<(typeof api.games)[":gameId"]["$get"], 200>;

export const gameContextQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["gameContext", gameId],
    queryFn: async () => read(api.games[":gameId"].context.$get({ param: { gameId } })),
  });
export type GameContext = InferResponseType<(typeof api.games)[":gameId"]["context"]["$get"], 200>;
