import { GROUP_LABEL, num, pct, signed } from "../../lib/format.ts";
import type { Profile } from "../../lib/queries.ts";
import { Card, PercentileBar } from "../m3.tsx";
import { RecentGames } from "./RecentGames.tsx";

type Stat = keyof NonNullable<Profile["percentiles"]>["values"];

const GROUPS: { title: string; stats: [Stat, string][] }[] = [
  {
    title: "Scoring",
    stats: [
      ["pts", "Points"],
      ["tsPct", "True shooting %"],
      ["efgPct", "Effective FG %"],
      ["fgPct", "Field goal %"],
      ["fg3Pct", "3-point %"],
      ["ftPct", "Free throw %"],
    ],
  },
  {
    title: "Playmaking",
    stats: [
      ["ast", "Assists"],
      ["astPct", "Assist %"],
      ["usgPct", "Usage %"],
      ["tov", "Turnovers (fewer is better)"],
    ],
  },
  {
    title: "Defense and rebounding",
    stats: [
      ["reb", "Rebounds"],
      ["rebPct", "Rebound %"],
      ["stl", "Steals"],
      ["blk", "Blocks"],
      ["defRating", "Defensive rating (lower is better)"],
    ],
  },
  { title: "Team impact", stats: [["netRating", "Net rating"]] },
];

export function OverviewTab({ profile }: { profile: Profile }) {
  const { stats: s, percentiles: p, season, seasonType } = profile;
  if (!s) return null;
  const made = (m: number, a: number) => `${num(m)} of ${num(a)}`;
  const rows: [string, string, string?][] = [
    ["Games", String(s.gp)],
    ["Minutes", num(s.min)],
    ["Points", num(s.pts)],
    ["Rebounds", num(s.reb)],
    ["Assists", num(s.ast)],
    ["Steals", num(s.stl)],
    ["Blocks", num(s.blk)],
    ["Turnovers", num(s.tov)],
    ["Field goals", `${made(s.fgm, s.fga)} (${pct(s.fgPct)})`],
    ["3-pointers", `${made(s.fg3m, s.fg3a)} (${pct(s.fg3Pct)})`],
    ["Free throws", `${made(s.ftm, s.fta)} (${pct(s.ftPct)})`],
    ["True shooting", pct(s.tsPct), "Points per shot, counting 3s and free throws"],
    ["Usage", pct(s.usgPct), "Share of team plays the player finishes while on court"],
    ["Plus/minus", signed(s.plusMinus), "Team points minus opponent points while on court"],
    ["Net rating", signed(s.netRating), "Same as plus/minus, per 100 possessions"],
  ];

  return (
    <div className="grid grid-cols-1 gap-4 pt-4 lg:grid-cols-[3fr_2fr]">
      <Card
        title="How the player ranks"
        subtitle={
          p
            ? `Percentile among ${p.poolSize} ${GROUP_LABEL[p.group]} in the ${season} ${seasonType === "Playoffs" ? "playoffs" : "regular season"} with at least 10 games and 15 minutes a game. 100 = best.`
            : undefined
        }
      >
        {!p?.qualified ? (
          <p className="body-medium text-on-surface-variant">
            Not ranked: needs at least 10 games and 15 minutes a game this season (has {s.gp} games,{" "}
            {num(s.min)} minutes a game).
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            {GROUPS.map((g) => (
              <div key={g.title} className="flex flex-col gap-2">
                <h3 className="title-small text-on-surface-variant">{g.title}</h3>
                {g.stats.map(([key, label]) => (
                  <PercentileBar key={key} label={label} value={p.values[key] ?? null} />
                ))}
              </div>
            ))}
            <p className="body-small text-on-surface-variant">
              Example: 80 means the player is higher than 80% of {GROUP_LABEL[p.group]}. For
              turnovers and defensive rating, fewer is better, so the bar is flipped. “—” means too
              few players to compare.
            </p>
          </div>
        )}
      </Card>
      <div className="flex min-w-0 flex-col gap-4">
        <RecentGames profile={profile} />
        <Card title="Season averages" subtitle="Per game unless marked %">
          <dl className="body-medium divide-y divide-outline-variant">
            {rows.map(([label, value, hint]) => (
              <div key={label} className="flex items-baseline justify-between gap-4 py-2">
                <dt className="text-on-surface-variant">
                  {label}
                  {hint && <span className="body-small block">{hint}</span>}
                </dt>
                <dd className="tabular text-right">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    </div>
  );
}
