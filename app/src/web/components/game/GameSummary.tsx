/**
 * Summary of a finished game: team comparison bars, game leaders and each team's
 * season so far. Away team = series colour 1 (blue), home = series colour 2 (orange),
 * the same validated pair the Compare screen uses; every bar also prints its value.
 */
import { Link } from "@tanstack/react-router";
import { num, ordinal, pct, record } from "../../lib/format.ts";
import type { GameContext, GameDetail, GameInfo } from "../../lib/queries.ts";
import { Card } from "../m3.tsx";
import { PlayerAvatar } from "../PlayerAvatar.tsx";
import { TeamLogo } from "../TeamLogo.tsx";

const AWAY = "var(--series-1)";
const HOME = "var(--series-2)";

type Totals = GameDetail["box"][number]["totals"];
type Line = GameDetail["box"][number]["players"][number];

const ratio = (m: number, a: number) => (a ? m / a : null);

const COMPARE: {
  label: string;
  value: (t: Totals) => number | null;
  show: (v: number | null) => string;
  lowerIsBetter?: boolean;
}[] = [
  { label: "Field goal %", value: (t) => ratio(t.fgm, t.fga), show: (v) => pct(v) },
  { label: "3-point %", value: (t) => ratio(t.fg3m, t.fg3a), show: (v) => pct(v) },
  { label: "Free throw %", value: (t) => ratio(t.ftm, t.fta), show: (v) => pct(v) },
  { label: "Rebounds", value: (t) => t.reb, show: (v) => num(v, 0) },
  { label: "Assists", value: (t) => t.ast, show: (v) => num(v, 0) },
  { label: "Steals", value: (t) => t.stl, show: (v) => num(v, 0) },
  { label: "Blocks", value: (t) => t.blk, show: (v) => num(v, 0) },
  { label: "Turnovers", value: (t) => t.tov, show: (v) => num(v, 0), lowerIsBetter: true },
];

function Legend({ info }: { info: GameInfo }) {
  return (
    <div className="body-small mb-3 flex items-center justify-between text-on-surface-variant">
      {[info.away, info.home].map((t, i) => (
        <span key={t.teamId} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="h-2 w-4 rounded-full"
            style={{ background: i === 0 ? AWAY : HOME }}
          />
          <TeamLogo teamId={t.teamId} abbr={t.abbr} size={20} />
          {t.abbr}
        </span>
      ))}
    </div>
  );
}

export type BarRow = {
  label: string;
  away: number | null;
  home: number | null;
  show: (v: number | null) => string;
  lowerIsBetter?: boolean;
};

/** Mirrored bars: away grows left (blue), home grows right (orange); better value in bold. */
export function CompareBars({
  rows,
  info,
  title,
  subtitle,
}: {
  rows: BarRow[];
  info: GameInfo;
  title: string;
  subtitle: string;
}) {
  return (
    <Card title={title} subtitle={subtitle}>
      <Legend info={info} />
      <div className="flex flex-col gap-3">
        {rows.map((row) => {
          const a = row.away;
          const h = row.home;
          const max = Math.max(a ?? 0, h ?? 0) || 1;
          const better =
            a === null || h === null || a === h
              ? null
              : (row.lowerIsBetter ? a < h : a > h)
                ? "away"
                : "home";
          return (
            <div key={row.label}>
              <p className="label-medium mb-1 text-center text-on-surface-variant">{row.label}</p>
              <div className="grid grid-cols-[3.5rem_1fr_1fr_3.5rem] items-center gap-2">
                <span
                  className={`tabular text-left ${better === "away" ? "title-small" : "body-medium"}`}
                >
                  {row.show(a)}
                </span>
                <span className="flex h-2 justify-end rounded-l-full bg-surface-container-highest">
                  <span
                    className="h-2 rounded-l-full"
                    style={{ width: `${((a ?? 0) / max) * 100}%`, background: AWAY }}
                  />
                </span>
                <span className="flex h-2 rounded-r-full bg-surface-container-highest">
                  <span
                    className="h-2 rounded-r-full"
                    style={{ width: `${((h ?? 0) / max) * 100}%`, background: HOME }}
                  />
                </span>
                <span
                  className={`tabular text-right ${better === "home" ? "title-small" : "body-medium"}`}
                >
                  {row.show(h)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function TeamComparison({ g, info }: { g: GameDetail; info: GameInfo }) {
  const [away, home] = g.box;
  if (!away || !home) return null;
  return (
    <CompareBars
      title="Team comparison"
      subtitle="This game. Better value in bold."
      info={info}
      rows={COMPARE.map((r) => ({
        label: r.label,
        away: r.value(away.totals),
        home: r.value(home.totals),
        show: r.show,
        lowerIsBetter: r.lowerIsBetter,
      }))}
    />
  );
}

const LEAD: { key: "pts" | "reb" | "ast"; label: string }[] = [
  { key: "pts", label: "Points" },
  { key: "reb", label: "Rebounds" },
  { key: "ast", label: "Assists" },
];

function leader(players: Line[], key: "pts" | "reb" | "ast") {
  return [...players].sort((x, y) => y[key] - x[key] || y.min - x.min)[0] ?? null;
}

function LeaderCell({
  p,
  stat,
  align,
}: {
  p: Line | null;
  stat: "pts" | "reb" | "ast";
  align: "left" | "right";
}) {
  if (!p) return <span />;
  const line = `${p.pts} PTS · ${p.reb} REB · ${p.ast} AST`;
  return (
    <Link
      to="/players/$playerId"
      params={{ playerId: String(p.playerId) }}
      className={`state-layer flex min-w-0 items-center gap-3 rounded-md p-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      <PlayerAvatar playerId={p.playerId} size={40} />
      <span className="min-w-0">
        <span className="title-small block break-words">{p.name}</span>
        <span className="headline-small tabular block">{p[stat]}</span>
        <span className="body-small hidden text-on-surface-variant sm:block">{line}</span>
      </span>
    </Link>
  );
}

function GameLeaders({ g }: { g: GameDetail }) {
  const [away, home] = g.box;
  if (!away || !home) return null;
  const awayTop = leader(away.players, "pts");
  const homeTop = leader(home.players, "pts");
  return (
    <Card
      title="Game leaders"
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
      <div className="flex flex-col divide-y divide-outline-variant">
        {LEAD.map(({ key, label }) => (
          <div key={key} className="py-2">
            <p className="label-medium text-center text-on-surface-variant">{label}</p>
            <div className="grid grid-cols-2 items-center gap-2">
              <LeaderCell p={leader(away.players, key)} stat={key} align="left" />
              <LeaderCell p={leader(home.players, key)} stat={key} align="right" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

type Side = GameContext["home"];

export function SeasonSoFar({ ctx, info }: { ctx: GameContext; info: GameInfo }) {
  const sides: [Side, GameInfo["home"]][] = [
    [ctx.away, info.away],
    [ctx.home, info.home],
  ];
  const rank = (s: Side, k: keyof Side["ranks"]) => {
    const r = s.ranks[k];
    return r ? ` (${ordinal(r)})` : "";
  };
  const rows: [string, (s: Side) => string][] = [
    ["Record", (s) => (s.season ? (record(s.season.wins, s.season.losses) ?? "—") : "—")],
    ["Points", (s) => `${num(s.season?.pts)}${rank(s, "pts")}`],
    ["Points allowed", (s) => `${num(s.season?.oppPts)}${rank(s, "oppPts")}`],
    ["Rebounds", (s) => `${num(s.season?.reb)}${rank(s, "reb")}`],
    ["Assists", (s) => `${num(s.season?.ast)}${rank(s, "ast")}`],
    ["Turnovers", (s) => `${num(s.season?.tov)}${rank(s, "tov")}`],
    ["Field goal %", (s) => `${pct(s.season?.fgPct)}${rank(s, "fgPct")}`],
    ["3-point %", (s) => `${pct(s.season?.fg3Pct)}${rank(s, "fg3Pct")}`],
  ];
  const type = ctx.seasonType === "Playoffs" ? "playoffs" : "regular season";
  return (
    <Card
      title="Season so far"
      subtitle={`Per game in the ${ctx.season} ${type}, ${ctx.throughGame ? "including" : "before"} this game. League rank (of ${ctx.home.teamsRanked} teams) in brackets.`}
    >
      <div className="overflow-x-auto">
        <table className="body-medium w-full border-collapse">
          <caption className="sr-only">Season stats for both teams</caption>
          <thead>
            <tr className="border-b border-outline-variant">
              <th scope="col" className="w-[30%]" />
              {sides.map(([, t]) => (
                <th key={t.teamId} scope="col" className="label-large h-12 pl-1 text-right">
                  <span className="inline-flex items-center gap-1.5">
                    <TeamLogo teamId={t.teamId} abbr={t.abbr} size={20} />
                    {t.abbr}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-outline-variant last:border-0">
                <th scope="row" className="h-10 text-left font-normal text-on-surface-variant">
                  {label}
                </th>
                {sides.map(([s]) => (
                  <td key={s.teamId} className="tabular pl-1 text-right">
                    {value(s)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className="h-12 text-left font-normal text-on-surface-variant">
                Previous 5
              </th>
              {sides.map(([s]) => (
                <td key={s.teamId} className="pl-1 text-right">
                  <span className="inline-flex gap-px">
                    {[...s.lastGames].reverse().map((r) => (
                      <Link
                        key={r.gameId}
                        to="/games/$gameId"
                        params={{ gameId: r.gameId }}
                        title={`${r.won ? "Won" : "Lost"} ${r.pts}-${r.oppPts} ${r.home ? "vs" : "at"} ${r.oppAbbr}`}
                        className={`label-small inline-flex size-[18px] items-center justify-center rounded-full ${r.won ? "bg-primary-container text-on-primary-container" : "bg-surface-container-highest text-on-surface-variant"}`}
                      >
                        {r.won ? "W" : "L"}
                      </Link>
                    ))}
                  </span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="body-small mt-2 text-on-surface-variant">
        Previous 5 games, oldest on the left. Tap a result to open that game.
      </p>
    </Card>
  );
}

export function GameSummary({
  g,
  info,
  ctx,
}: {
  g: GameDetail;
  info: GameInfo;
  ctx: GameContext | undefined;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 pt-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-4">
        <GameLeaders g={g} />
        {ctx && <SeasonSoFar ctx={ctx} info={info} />}
      </div>
      <TeamComparison g={g} info={info} />
    </div>
  );
}
