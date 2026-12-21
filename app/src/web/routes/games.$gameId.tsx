import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShotChart } from "../components/charts/ShotChart.tsx";
import { GamePreview } from "../components/game/GamePreview.tsx";
import { GameSummary } from "../components/game/GameSummary.tsx";
import { Icon } from "../components/Icon.tsx";
import {
  Card,
  type Column,
  DataTable,
  EmptyState,
  ErrorState,
  LinearProgress,
  Tabs,
} from "../components/m3.tsx";
import { TeamLogo } from "../components/TeamLogo.tsx";
import {
  awaitingResult,
  date,
  localGameDate,
  num,
  pct,
  record,
  signed,
  tipoffTime,
} from "../lib/format.ts";
import {
  type GameDetail,
  type GameInfo,
  gameContextQuery,
  gameInfoQuery,
  gameQuery,
} from "../lib/queries.ts";
import { useTitle } from "../lib/useTitle.ts";

type Tab = "summary" | "box" | "shots";
const TABS: { value: Tab; label: string }[] = [
  { value: "summary", label: "Summary" },
  { value: "box", label: "Box score" },
  { value: "shots", label: "Shot charts" },
];

export const Route = createFileRoute("/games/$gameId")({
  validateSearch: (s: Record<string, unknown>): { tab?: Exclude<Tab, "summary"> } =>
    s.tab === "box" || s.tab === "shots" ? { tab: s.tab } : {},
  // Prefetch on hover/navigation; the page reads the same queries from the cache.
  loader: ({ context, params }) => {
    void context.queryClient.prefetchQuery(gameInfoQuery(params.gameId));
    void context.queryClient.prefetchQuery(gameContextQuery(params.gameId));
  },
  component: GamePage,
});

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
  const info = useQuery(gameInfoQuery(gameId));
  const hasBox = info.data?.hasBoxScore ?? false;
  const game = useQuery({ ...gameQuery(gameId), enabled: hasBox });
  const context = useQuery({
    ...gameContextQuery(gameId),
    enabled: hasBox || info.data?.status === "upcoming",
  });
  const tab: Tab = Route.useSearch().tab ?? "summary";
  const navigate = Route.useNavigate();
  const t = info.data;
  useTitle(t ? `${t.away.abbr} at ${t.home.abbr} · ${date(localGameDate(t))}` : null);
  const error = info.error ?? game.error;
  if (error) {
    return (
      <div className="flex flex-col gap-4 pt-4">
        <ErrorState error={error} />
        <Link to="/games" className="label-large text-primary">
          All games
        </Link>
      </div>
    );
  }
  if (!info.data) return <LinearProgress />;
  const i = info.data;

  return (
    <div className="flex flex-col gap-4 pt-2">
      <Scoreboard info={i} />
      {i.status !== "final" ? (
        <>
          {awaitingResult(i) && (
            <p className="body-medium flex items-center gap-2 rounded-md bg-secondary-container p-3 text-on-secondary-container">
              <Icon name="info" size={20} />
              This game has started or finished. Its score and stats appear after you run
              refresh-data.bat.
            </p>
          )}
          {context.error ? (
            <ErrorState error={context.error} />
          ) : !context.data ? (
            <LinearProgress />
          ) : (
            <GamePreview ctx={context.data} info={i} />
          )}
        </>
      ) : !hasBox ? (
        <EmptyState
          icon="info"
          title="Box score not downloaded yet"
          body="This game finished after the last data refresh. Run refresh-data.bat to get its stats."
        />
      ) : !game.data ? (
        <LinearProgress />
      ) : (
        <>
          <Tabs
            tabs={TABS}
            value={tab}
            onChange={(t) => navigate({ search: t === "summary" ? {} : { tab: t }, replace: true })}
          />
          <div role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label}>
            {tab === "summary" && <GameSummary g={game.data} info={i} ctx={context.data} />}
            {tab === "box" && <BoxScores g={game.data} />}
            {tab === "shots" && <ShotCharts g={game.data} />}
          </div>
        </>
      )}
    </div>
  );
}

/** Header for any game: teams with logos and records, score or tip-off, arena. */
function Scoreboard({ info: i }: { info: GameInfo }) {
  const final = i.status === "final";
  const winner =
    final && i.home.score !== null && i.away.score !== null
      ? i.home.score > i.away.score
        ? i.home.teamId
        : i.away.teamId
      : null;
  const time = tipoffTime(i.tipoffUtc);
  const side = (s: GameInfo["home"], where: string) => {
    const won = winner === s.teamId;
    const rec = record(s.wins, s.losses);
    return (
      <div className="flex flex-col items-center gap-1 text-center">
        <TeamLogo teamId={s.teamId} abbr={s.abbr} size={56} />
        <Link
          to="/games"
          search={{ teams: s.abbr }}
          className="title-large hover:underline"
          title={`All ${s.name} games`}
        >
          {s.abbr}
        </Link>
        <span className="body-small text-on-surface-variant">{s.name}</span>
        <span className="body-small whitespace-nowrap text-on-surface-variant">
          {rec ? `${rec} · ` : ""}
          {where}
        </span>
        {final && (
          <span className={`display-small tabular ${won ? "" : "text-on-surface-variant"}`}>
            {s.score}
          </span>
        )}
        {won && <span className="label-medium text-primary">Win</span>}
      </div>
    );
  };
  const typeLabel = i.seasonType === "Playoffs" ? "Playoffs" : "Regular season";
  return (
    <Card variant="filled">
      <p className="body-medium text-center text-on-surface-variant">
        {date(localGameDate(i))} · {i.season} {typeLabel.toLowerCase()}
        {i.label ? ` · ${i.label}` : ""}
        {i.seriesText ? ` · ${i.seriesText}` : ""}
      </p>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-4">
        {side(i.away, "Away")}
        <span className="title-medium self-center text-center text-on-surface-variant">
          {final
            ? "Final"
            : i.status === "live"
              ? "Live"
              : awaitingResult(i)
                ? "Awaiting result"
                : (time ?? i.statusText)}
        </span>
        {side(i.home, "Home")}
      </div>
      {i.arena && (
        <p className="body-small mt-3 flex items-center justify-center gap-1 text-on-surface-variant">
          <Icon name="stadium" size={16} />
          {i.arena}
          {i.arenaCity ? `, ${i.arenaCity}` : ""}
        </p>
      )}
    </Card>
  );
}

function BoxScores({ g }: { g: GameDetail }) {
  return (
    <div className="flex flex-col gap-4 pt-4">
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
    </div>
  );
}

function ShotCharts({ g }: { g: GameDetail }) {
  return (
    <div className="grid grid-cols-1 gap-4 pt-4 lg:grid-cols-2">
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
  );
}
