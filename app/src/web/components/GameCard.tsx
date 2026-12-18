import { Link } from "@tanstack/react-router";
import { record, tipoffTime } from "../lib/format.ts";
import type { ScheduledGame } from "../lib/queries.ts";
import { TeamLogo } from "./TeamLogo.tsx";

type Side = ScheduledGame["home"];

/**
 * One game as an M3 outlined card: away team on top, home team below.
 * Finished: scores, winner in bold. Upcoming: local tip-off time and records.
 * The whole card links to the game page.
 */
export function GameCard({ game }: { game: ScheduledGame }) {
  const final = game.status === "final";
  const winner =
    final && game.home.score !== null && game.away.score !== null
      ? game.home.score > game.away.score
        ? game.home.teamId
        : game.away.teamId
      : null;

  const line = (side: Side, where: "away" | "home") => {
    const won = winner === side.teamId;
    const lost = winner !== null && !won;
    const rec = record(side.wins, side.losses);
    return (
      <span className="flex items-center gap-3">
        <TeamLogo teamId={side.teamId} abbr={side.abbr} size={28} />
        <span className="min-w-0 flex-1 truncate">
          <span className={`title-medium ${lost ? "text-on-surface-variant" : ""}`}>
            {side.abbr}
          </span>
          <span className="body-small ml-2 text-on-surface-variant">
            {rec ? `${rec} · ` : ""}
            {where}
          </span>
        </span>
        {final && (
          <span
            className={`tabular ${won ? "title-large" : "title-large text-on-surface-variant"}`}
          >
            {side.score}
          </span>
        )}
      </span>
    );
  };

  const time = tipoffTime(game.tipoffUtc);
  const status = final
    ? "Final"
    : game.status === "live"
      ? "In progress"
      : (time ?? game.statusText);
  const extras = [game.label, game.seriesText].filter(Boolean).join(" · ");

  return (
    <Link
      to="/games/$gameId"
      params={{ gameId: game.gameId }}
      aria-label={
        final
          ? `${game.away.name} ${game.away.score}, at ${game.home.name} ${game.home.score}, final`
          : `${game.away.name} at ${game.home.name}, ${status}`
      }
      className="state-layer flex h-full flex-col gap-2 rounded-md border border-outline-variant bg-surface p-4"
    >
      {line(game.away, "away")}
      {line(game.home, "home")}
      <span className="label-medium mt-1 flex flex-wrap items-center gap-x-2 text-on-surface-variant">
        <span className={final ? "" : "text-primary"}>{status}</span>
        {game.seasonType === "Playoffs" && <span>· Playoffs</span>}
        {extras && <span className="truncate">· {extras}</span>}
        {final && !game.hasBoxScore && <span>· Box score after next refresh</span>}
      </span>
    </Link>
  );
}
