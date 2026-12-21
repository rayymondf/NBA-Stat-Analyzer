/**
 * Preview of a game not played yet: key players, the season so far for both teams
 * (record, averages with league ranks, previous 5) and earlier meetings this season.
 * Every number comes from the database; nothing here predicts the result.
 */
import { Link } from "@tanstack/react-router";
import { num } from "../../lib/format.ts";
import type { GameContext, GameInfo } from "../../lib/queries.ts";
import { GameCard } from "../GameCard.tsx";
import { Card, EmptyState } from "../m3.tsx";
import { PlayerAvatar } from "../PlayerAvatar.tsx";
import { TeamLogo } from "../TeamLogo.tsx";
import { SeasonSoFar } from "./GameSummary.tsx";

type Side = GameContext["home"];

function KeyPlayers({ ctx, info }: { ctx: GameContext; info: GameInfo }) {
  const sides: [Side, GameInfo["home"]][] = [
    [ctx.away, info.away],
    [ctx.home, info.home],
  ];
  const awayTop = ctx.away.topScorers[0];
  const homeTop = ctx.home.topScorers[0];
  return (
    <Card
      title="Key players"
      subtitle="Top scorers this season (5+ games), per game."
      action={
        awayTop && homeTop ? (
          <Link
            to="/compare"
            search={{ ids: `${awayTop.playerId},${homeTop.playerId}` }}
            className="label-large text-primary hover:underline"
          >
            Compare top scorers
          </Link>
        ) : undefined
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {sides.map(([s, t]) => (
          <div key={t.teamId} className="min-w-0">
            <p className="title-small mb-1 flex items-center gap-1.5">
              <TeamLogo teamId={t.teamId} abbr={t.abbr} size={20} />
              {t.abbr}
            </p>
            {s.topScorers.length ? (
              <ul className="flex flex-col">
                {s.topScorers.map((p) => (
                  <li key={p.playerId}>
                    <Link
                      to="/players/$playerId"
                      params={{ playerId: String(p.playerId) }}
                      className="state-layer flex min-w-0 items-center gap-3 rounded-md p-2"
                    >
                      <PlayerAvatar playerId={p.playerId} size={40} />
                      <span className="min-w-0">
                        <span className="title-small block truncate">{p.name}</span>
                        <span className="body-small tabular block text-on-surface-variant">
                          {num(p.pts)} PTS · {num(p.reb)} REB · {num(p.ast)} AST
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="body-medium text-on-surface-variant">
                No player stats yet this season.
              </p>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
}

function HeadToHead({ ctx }: { ctx: GameContext }) {
  const games = [...ctx.headToHead].sort((a, b) => a.date.localeCompare(b.date));
  return (
    <Card title="Head to head" subtitle={`Other games between these teams in ${ctx.season}.`}>
      {games.length ? (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {games.map((g) => (
            <li key={g.gameId}>
              <GameCard game={g} showDate />
            </li>
          ))}
        </ul>
      ) : (
        <p className="body-medium text-on-surface-variant">This is their only game this season.</p>
      )}
    </Card>
  );
}

export function GamePreview({ ctx, info }: { ctx: GameContext | undefined; info: GameInfo }) {
  if (!ctx) return null;
  const noStats = !ctx.home.season && !ctx.away.season;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <KeyPlayers ctx={ctx} info={info} />
        <HeadToHead ctx={ctx} />
      </div>
      {noStats ? (
        <EmptyState
          icon="event"
          title="No games played yet"
          body="Season stats appear once both teams have played."
        />
      ) : (
        <SeasonSoFar ctx={ctx} info={info} />
      )}
    </div>
  );
}
