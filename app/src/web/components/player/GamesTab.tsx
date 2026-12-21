import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { date, num, signed } from "../../lib/format.ts";
import { type Game, gamesQuery, type SeasonFilter } from "../../lib/queries.ts";
import { TrendChart } from "../charts/TrendChart.tsx";
import {
  Card,
  type Column,
  DataTable,
  EmptyState,
  ErrorState,
  FilterChip,
  LinearProgress,
} from "../m3.tsx";

const TREND = [
  { key: "pts", label: "Points" },
  { key: "reb", label: "Rebounds" },
  { key: "ast", label: "Assists" },
  { key: "min", label: "Minutes" },
] as const;
type TrendKey = (typeof TREND)[number]["key"];

/** "DAL @ BKN" -> "@ BKN"; "BOS vs. NYK" -> "vs NYK". */
export function opponent(matchup: string) {
  const away = matchup.split(" @ ");
  if (away.length === 2) return `@ ${away[1]}`;
  const home = matchup.split(" vs. ");
  return home.length === 2 ? `vs ${home[1]}` : matchup;
}

const shots = (m: number, a: number) => `${m}-${a}`;

const COLUMNS: Column<Game>[] = [
  {
    key: "date",
    header: "Date",
    cell: (g) => (
      <Link
        to="/games/$gameId"
        params={{ gameId: g.gameId }}
        className="text-primary hover:underline"
      >
        {date(g.gameDate)}
      </Link>
    ),
  },
  { key: "opp", header: "Opponent", cell: (g) => opponent(g.matchup) },
  {
    key: "wl",
    header: "Result",
    cell: (g) => (g.wl === "W" ? "Win" : g.wl === "L" ? "Loss" : "—"),
  },
  {
    key: "min",
    header: "MIN",
    title: "Minutes played",
    align: "right",
    cell: (g) => num(g.min, 0),
  },
  { key: "pts", header: "PTS", title: "Points", align: "right", cell: (g) => g.pts },
  { key: "reb", header: "REB", title: "Rebounds", align: "right", cell: (g) => g.reb },
  { key: "ast", header: "AST", title: "Assists", align: "right", cell: (g) => g.ast },
  { key: "stl", header: "STL", title: "Steals", align: "right", cell: (g) => g.stl },
  { key: "blk", header: "BLK", title: "Blocks", align: "right", cell: (g) => g.blk },
  { key: "tov", header: "TOV", title: "Turnovers", align: "right", cell: (g) => g.tov },
  {
    key: "fg",
    header: "FG",
    title: "Field goals made-attempted",
    align: "right",
    cell: (g) => shots(g.fgm, g.fga),
  },
  {
    key: "3p",
    header: "3P",
    title: "3-pointers made-attempted",
    align: "right",
    cell: (g) => shots(g.fg3m, g.fg3a),
  },
  {
    key: "ft",
    header: "FT",
    title: "Free throws made-attempted",
    align: "right",
    cell: (g) => shots(g.ftm, g.fta),
  },
  {
    key: "pm",
    header: "+/−",
    title: "Team points minus opponent points while on court",
    align: "right",
    cell: (g) => signed(g.plusMinus, 0),
  },
];

export function GamesTab({ playerId, filter }: { playerId: number; filter: SeasonFilter }) {
  const [stat, setStat] = useState<TrendKey>("pts");
  const q = useQuery(gamesQuery(playerId, filter));
  if (q.error)
    return (
      <div className="pt-4">
        <ErrorState error={q.error} />
      </div>
    );
  if (!q.data)
    return (
      <div className="pt-4">
        <LinearProgress />
      </div>
    );
  const games = q.data;
  if (games.length === 0) {
    return (
      <EmptyState icon="info" title="No games" body="No game log for this player and season." />
    );
  }
  const label = TREND.find((t) => t.key === stat)?.label ?? stat;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Card title="Game by game" subtitle="Oldest game on the left, newest on the right.">
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Stat to chart">
          {TREND.map((t) => (
            <FilterChip key={t.key} selected={stat === t.key} onClick={() => setStat(t.key)}>
              {t.label}
            </FilterChip>
          ))}
        </div>
        <TrendChart
          statLabel={label}
          points={games.map((g) => ({
            date: g.gameDate,
            value: stat === "min" ? Math.round(g.min) : g[stat],
            label: opponent(g.matchup),
          }))}
        />
      </Card>
      <Card
        title="Game log"
        subtitle={`${games.length} games, newest first. Pick a date to open that game.`}
      >
        <DataTable
          caption="Game log"
          columns={COLUMNS}
          rows={[...games].reverse()}
          rowKey={(g) => g.gameId}
        />
        <p className="body-small mt-3 text-on-surface-variant">
          MIN minutes · PTS points · REB rebounds · AST assists · STL steals · BLK blocks · TOV
          turnovers · FG, 3P, FT shots made-attempted · +/− team points minus opponent points while
          the player was on the court.
        </p>
      </Card>
    </div>
  );
}
