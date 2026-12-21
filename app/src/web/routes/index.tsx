import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { GameCard } from "../components/GameCard.tsx";
import {
  Card,
  ErrorState,
  FilterChip,
  LinearProgress,
  ListItemLink,
  SelectField,
} from "../components/m3.tsx";
import { PlayerAvatar } from "../components/PlayerAvatar.tsx";
import { PlayerSearch } from "../components/PlayerSearch.tsx";
import { date, num, pct } from "../lib/format.ts";
import { type LeaderStat, leadersQuery, metaQuery, scheduleQuery } from "../lib/queries.ts";
import { useTitle } from "../lib/useTitle.ts";

export const Route = createFileRoute("/")({ component: HomePage });

const LEADER_STATS: { value: LeaderStat; label: string; unit: string }[] = [
  { value: "pts", label: "Points", unit: "points a game" },
  { value: "reb", label: "Rebounds", unit: "rebounds a game" },
  { value: "ast", label: "Assists", unit: "assists a game" },
  { value: "stl", label: "Steals", unit: "steals a game" },
  { value: "blk", label: "Blocks", unit: "blocks a game" },
  { value: "tsPct", label: "True shooting", unit: "true shooting %" },
];

function HomePage() {
  useTitle(null);
  const [q, setQ] = useState("");
  const meta = useQuery(metaQuery());

  return (
    <div className="flex flex-col gap-6 pt-2">
      <div>
        <h1 className="headline-medium">Find a player</h1>
        <p className="body-medium mt-1 text-on-surface-variant">
          See a player’s season, shot chart, game log and on/off impact.
        </p>
      </div>
      <PlayerSearch value={q} onChange={setQ} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
        <Leaders seasons={meta.data?.seasons} />
        <div className="flex min-w-0 flex-col gap-4">
          <GamesCard />
          <AboutData meta={meta.data} error={meta.error} />
        </div>
      </div>
    </div>
  );
}

function Leaders({ seasons }: { seasons?: { season: string; seasonType: string }[] }) {
  const [stat, setStat] = useState<LeaderStat>("pts");
  const regular = [
    ...new Set(
      (seasons ?? []).filter((s) => s.seasonType === "Regular Season").map((s) => s.season),
    ),
  ];
  const [season, setSeason] = useState<string | undefined>(undefined);
  const shown = season ?? regular[0];
  const leaders = useQuery(leadersQuery(stat, { season: shown, seasonType: "Regular Season" }));
  const info = LEADER_STATS.find((s) => s.value === stat);

  return (
    <Card
      title="League leaders"
      subtitle="Regular season. Only players with at least 10 games and 15 minutes a game."
      action={
        regular.length > 1 && shown ? (
          <SelectField
            label="Season"
            value={shown}
            options={regular.map((s) => ({ value: s, label: s }))}
            onChange={setSeason}
          />
        ) : undefined
      }
    >
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Rank by">
        {LEADER_STATS.map((s) => (
          <FilterChip key={s.value} selected={stat === s.value} onClick={() => setStat(s.value)}>
            {s.label}
          </FilterChip>
        ))}
      </div>
      {leaders.isFetching && <LinearProgress />}
      {leaders.error && <ErrorState error={leaders.error} />}
      {leaders.data && (
        <ol aria-label={`Leaders in ${info?.label ?? stat}`} className="-mx-4">
          {leaders.data.players.map((p, i) => (
            <li key={p.playerId}>
              <ListItemLink
                to="/players/$playerId"
                params={{ playerId: String(p.playerId) }}
                headline={p.name}
                supporting={`${p.teamAbbr ?? "—"} · ${p.gp} games`}
                leading={
                  <>
                    <span className="title-small tabular w-6 text-center text-on-surface-variant">
                      {i + 1}
                    </span>
                    <PlayerAvatar playerId={p.playerId} />
                  </>
                }
                trailing={
                  <span className="title-medium tabular text-on-surface">
                    {stat === "tsPct" ? pct(p.value) : num(p.value)}
                  </span>
                }
              />
            </li>
          ))}
        </ol>
      )}
      {info && (
        <p className="body-small mt-2 text-on-surface-variant">
          Numbers are {info.unit}
          {stat === "tsPct" &&
            ": scoring efficiency that also counts 3-pointers and free throws (60% is about 1.2 points per shot)"}
          .
        </p>
      )}
    </Card>
  );
}

function GamesCard() {
  const next = useQuery(scheduleQuery({ status: "upcoming", limit: 3 }));
  const latest = useQuery(scheduleQuery({ status: "final", limit: 3 }));
  const block = (title: string, q: typeof next, status: "upcoming" | "final") => (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h3 className="title-small text-on-surface-variant">{title}</h3>
        <Link to="/games" search={{ status }} className="label-large text-primary hover:underline">
          See all
        </Link>
      </div>
      {q.error ? <ErrorState error={q.error} /> : null}
      {q.data?.games.length === 0 && (
        <p className="body-medium text-on-surface-variant">None right now.</p>
      )}
      <ul className="flex flex-col gap-2">
        {q.data?.games.map((g) => (
          <li key={g.gameId}>
            <GameCard game={g} />
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <Card title="Games">
      <div className="flex flex-col gap-4">
        {block("Next up", next, "upcoming")}
        {block("Latest results", latest, "final")}
      </div>
    </Card>
  );
}

function AboutData({
  meta,
  error,
}: {
  meta?: {
    seasons: { season: string; seasonType: string }[];
    lastRefresh: string | null;
    model: string | null;
  };
  error: unknown;
}) {
  const seasons = [...new Set(meta?.seasons.map((s) => s.season) ?? [])];
  return (
    <Card title="About the data" variant="filled">
      {error ? (
        <ErrorState error={error} />
      ) : (
        <dl className="body-medium grid gap-3">
          <div>
            <dt className="label-medium text-on-surface-variant">Last updated</dt>
            <dd>{meta ? date(meta.lastRefresh) : "…"}</dd>
          </div>
          <div>
            <dt className="label-medium text-on-surface-variant">Seasons</dt>
            <dd>{meta ? seasons.join(", ") || "None yet" : "…"}</dd>
          </div>
          <div>
            <dt className="label-medium text-on-surface-variant">Shot model</dt>
            <dd>{meta ? (meta.model ?? "Not trained yet") : "…"}</dd>
          </div>
        </dl>
      )}
      <p className="body-small mt-3 text-on-surface-variant">
        Stats come from NBA.com and are saved on this computer. Run refresh-data.bat to download the
        newest games.
      </p>
    </Card>
  );
}
