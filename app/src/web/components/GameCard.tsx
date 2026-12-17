import { Link } from "@tanstack/react-router";
import type { GameSummary } from "../lib/queries.ts";

/** One game: away team on top, home team below, winner's line in bold. Links to the game page. */
export function GameCard({ game }: { game: GameSummary }) {
  const line = (side: GameSummary["home"], where: string) => (
    <span className="flex items-center justify-between gap-3">
      <span className="min-w-0 truncate">
        <span className={side.won ? "title-medium" : "body-large text-on-surface-variant"}>
          {side.abbr}
        </span>{" "}
        <span className="body-small text-on-surface-variant">{where}</span>
      </span>
      <span
        className={`tabular ${side.won ? "title-medium" : "body-large text-on-surface-variant"}`}
      >
        {side.pts}
      </span>
    </span>
  );
  return (
    <Link
      to="/games/$gameId"
      params={{ gameId: game.gameId }}
      aria-label={`${game.away.name} ${game.away.pts}, at ${game.home.name} ${game.home.pts}`}
      className="state-layer flex flex-col gap-1 rounded-md border border-outline-variant bg-surface px-4 py-3"
    >
      {line(game.away, "away")}
      {line(game.home, "home")}
      {game.seasonType === "Playoffs" && (
        <span className="label-small text-on-surface-variant">Playoffs</span>
      )}
    </Link>
  );
}
