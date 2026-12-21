/**
 * The player's last 5 games in the chosen season (each opens the game page) and, for
 * the current team, its next scheduled game. Links lead on to the full game log and
 * to all of the team's games.
 */
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  awaitingResult,
  date,
  dayLabel,
  localGameDate,
  localIsoDate,
  tipoffTime,
} from "../../lib/format.ts";
import { gamesQuery, metaQuery, type Profile, scheduleQuery } from "../../lib/queries.ts";
import { Card, ErrorState, LinearProgress } from "../m3.tsx";
import { TeamLogo } from "../TeamLogo.tsx";
import { opponent } from "./GamesTab.tsx";

function NextGame({ abbr }: { abbr: string }) {
  const next = useQuery(scheduleQuery({ status: "upcoming", teams: abbr, limit: 5 }));
  // Skip games already played but not refreshed yet.
  const game = next.data?.games.find((g) => !awaitingResult(g));
  if (!game) return null;
  const home = game.home.abbr === abbr;
  const opp = home ? game.away : game.home;
  const day = dayLabel(localGameDate(game), localIsoDate(new Date()));
  return (
    <Link
      to="/games/$gameId"
      params={{ gameId: game.gameId }}
      className="state-layer mb-2 flex items-center gap-3 rounded-md bg-secondary-container p-3 text-on-secondary-container"
    >
      <TeamLogo teamId={opp.teamId} abbr={opp.abbr} size={32} />
      <span className="min-w-0">
        <span className="label-medium block">Next game</span>
        <span className="title-small block">
          {home ? "vs" : "@"} {opp.name}
        </span>
        <span className="body-small block">
          {day}
          {tipoffTime(game.tipoffUtc) ? ` · ${tipoffTime(game.tipoffUtc)}` : ""}
        </span>
      </span>
    </Link>
  );
}

export function RecentGames({ profile }: { profile: Profile }) {
  const { player, season, seasonType } = profile;
  const games = useQuery(gamesQuery(player.playerId, { season, seasonType }));
  const meta = useQuery(metaQuery());
  const recent = games.data ? [...games.data].reverse().slice(0, 5) : [];
  // The team's next game only makes sense when looking at the newest season.
  const isCurrent = meta.data?.seasons[0]?.season === season;

  return (
    <Card
      title="Recent games"
      subtitle={`Last ${recent.length || 5} games, ${season} ${seasonType === "Playoffs" ? "playoffs" : "regular season"}. Tap one to see the full game.`}
    >
      {player.teamAbbr && isCurrent && <NextGame abbr={player.teamAbbr} />}
      {games.error ? (
        <ErrorState error={games.error} />
      ) : !games.data ? (
        <LinearProgress />
      ) : recent.length === 0 ? (
        <p className="body-medium text-on-surface-variant">No games this season.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {recent.map((g) => (
            <li key={g.gameId}>
              <Link
                to="/games/$gameId"
                params={{ gameId: g.gameId }}
                className="state-layer flex items-center gap-3 rounded-md px-2 py-2"
              >
                <span
                  className={`label-small inline-flex size-6 shrink-0 items-center justify-center rounded-full ${g.wl === "W" ? "bg-primary-container text-on-primary-container" : "bg-surface-container-highest text-on-surface-variant"}`}
                  title={g.wl === "W" ? "Win" : g.wl === "L" ? "Loss" : undefined}
                >
                  {g.wl ?? "–"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="title-small block">{opponent(g.matchup)}</span>
                  <span className="body-small block whitespace-nowrap text-on-surface-variant">
                    {date(g.gameDate)}
                  </span>
                </span>
                <span className="body-small sm:body-medium tabular text-right">
                  {g.pts} PTS · {g.reb} REB · {g.ast} AST
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        <Link
          from="/players/$playerId"
          to="."
          search={(s) => ({ ...s, tab: "games" as const })}
          className="label-large text-primary hover:underline"
        >
          Full game log
        </Link>
        {player.teamAbbr && (
          <Link
            to="/games"
            search={{ teams: player.teamAbbr }}
            className="label-large text-primary hover:underline"
          >
            All {player.teamAbbr} games
          </Link>
        )}
      </div>
    </Card>
  );
}
