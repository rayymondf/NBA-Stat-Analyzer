import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShotChart } from "../components/charts/ShotChart.tsx";
import { Card, type Column, DataTable, ErrorState, LinearProgress } from "../components/m3.tsx";
import { date, num, pct, signed } from "../lib/format.ts";
import { type GameDetail, gameQuery } from "../lib/queries.ts";

export const Route = createFileRoute("/games/$gameId")({ component: GamePage });

type Box = GameDetail["box"][number];
type Line = Box["players"][number];
type Row = Line | (Box["totals"] & { playerId: 0; name: string; min: null; plusMinus: null });

const made = (m: number, a: number) => `${m}-${a}`;

const COLUMNS: Column<Row>[] = [
  {
    key: "name",
    header: "Player",
    cell: (r) =>
      r.playerId ? (
        <Link
          to="/players/$playerId"
          params={{ playerId: String(r.playerId) }}
          className="text-primary hover:underline"
        >
          {r.name}
        </Link>
      ) : (
        <span className="font-medium">{r.name}</span>
      ),
  },
  { key: "min", header: "MIN", align: "right", cell: (r) => (r.min === null ? "" : num(r.min, 0)) },
  { key: "pts", header: "PTS", align: "right", cell: (r) => r.pts },
  { key: "reb", header: "REB", align: "right", cell: (r) => r.reb },
  { key: "ast", header: "AST", align: "right", cell: (r) => r.ast },
  { key: "stl", header: "STL", align: "right", cell: (r) => r.stl },
  { key: "blk", header: "BLK", align: "right", cell: (r) => r.blk },
  { key: "tov", header: "TOV", align: "right", cell: (r) => r.tov },
  { key: "fg", header: "FG", align: "right", cell: (r) => made(r.fgm, r.fga) },
  { key: "3p", header: "3P", align: "right", cell: (r) => made(r.fg3m, r.fg3a) },
  { key: "ft", header: "FT", align: "right", cell: (r) => made(r.ftm, r.fta) },
  {
    key: "pm",
    header: "+/−",
    align: "right",
    cell: (r) => (r.plusMinus === null ? "" : signed(r.plusMinus, 0)),
  },
];

function GamePage() {
  const { gameId } = Route.useParams();
  const game = useQuery(gameQuery(gameId));
  if (game.error) {
    return (
      <div className="flex flex-col gap-4 pt-4">
        <ErrorState error={game.error} />
        <Link to="/games" className="label-large text-primary">
          All games
        </Link>
      </div>
    );
  }
  if (!game.data) return <LinearProgress />;
  const g = game.data;

  const side = (s: GameDetail["home"], where: string) => (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="label-medium text-on-surface-variant">{where}</span>
      <span className="title-large">{s.abbr}</span>
      <span className="body-small text-on-surface-variant">{s.name}</span>
      <span className={`display-small tabular ${s.won ? "" : "text-on-surface-variant"}`}>
        {s.pts}
      </span>
      {s.won && <span className="label-medium text-primary">Win</span>}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pt-2">
      <Link
        to="/games"
        search={{ date: g.date }}
        className="label-large self-start text-primary hover:underline"
      >
        ← Games on {date(g.date)}
      </Link>
      <Card variant="filled">
        <p className="body-medium text-center text-on-surface-variant">
          {date(g.date)} · {g.season} {g.seasonType === "Playoffs" ? "playoffs" : "regular season"}{" "}
          · Final
        </p>
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-4">
          {side(g.away, "Away")}
          <span className="title-medium self-center text-on-surface-variant">at</span>
          {side(g.home, "Home")}
        </div>
      </Card>

      {g.box.map((team) => {
        const t = team.totals;
        const rows: Row[] = [
          ...team.players,
          { ...t, playerId: 0, name: "Team", min: null, plusMinus: null },
        ];
        return (
          <Card
            key={team.teamId}
            title={`${team.abbr} box score`}
            subtitle={`Shooting: FG ${pct(t.fga ? t.fgm / t.fga : null)} · 3P ${pct(t.fg3a ? t.fg3m / t.fg3a : null)} · FT ${pct(t.fta ? t.ftm / t.fta : null)}`}
          >
            <DataTable
              caption={`${team.abbr} box score`}
              columns={COLUMNS}
              rows={rows}
              rowKey={(r) => String(r.playerId)}
            />
          </Card>
        );
      })}
      <p className="body-small -mt-2 text-on-surface-variant">
        MIN minutes · PTS points · REB rebounds · AST assists · STL steals · BLK blocks · TOV
        turnovers · FG, 3P, FT made-attempted · +/− score change while the player was on the court.
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {g.box.map((team) => {
          const teamShots = g.shots.filter((s) => s.teamId === team.teamId);
          return (
            <Card key={team.teamId} title={`${team.abbr} shot chart`} subtitle="Hoop at the top.">
              {teamShots.length ? (
                <ShotChart shots={teamShots} label={`${team.abbr} shot chart`} />
              ) : (
                <p className="body-medium text-on-surface-variant">No shot locations recorded.</p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
