import { useQueries, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Card,
  EmptyState,
  ErrorState,
  InputChip,
  LinearProgress,
  SegmentedButton,
  SelectField,
} from "../components/m3.tsx";
import { PlayerAvatar } from "../components/PlayerAvatar.tsx";
import { PlayerSearch } from "../components/PlayerSearch.tsx";
import { DASH, GROUP_LABEL, num, pct, type SeasonType, signed } from "../lib/format.ts";
import { parseIds } from "../lib/ids.ts";
import { metaQuery, type Profile, profileQuery } from "../lib/queries.ts";
import { useTitle } from "../lib/useTitle.ts";

type Search = { ids?: string; season?: string; seasonType?: "Playoffs" };

export const Route = createFileRoute("/compare")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(s.ids !== undefined && parseIds(String(s.ids)).length
      ? { ids: parseIds(String(s.ids)).join(",") }
      : {}),
    ...(typeof s.season === "string" && /^\d{4}-\d{2}$/.test(s.season) ? { season: s.season } : {}),
    ...(s.seasonType === "Playoffs" ? { seasonType: "Playoffs" as const } : {}),
  }),
  component: ComparePage,
});

const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)"];

type Stats = NonNullable<Profile["stats"]>;
type Row = {
  label: string;
  value: (s: Stats) => number | null;
  show: (v: number | null) => string;
  /** Which way is better; omitted = no highlight. */
  better?: "high" | "low";
};
const ROWS: { title: string; rows: Row[] }[] = [
  {
    title: "Per game",
    rows: [
      { label: "Games", value: (s) => s.gp, show: (v) => num(v, 0) },
      { label: "Minutes", value: (s) => s.min, show: num },
      { label: "Points", value: (s) => s.pts, show: num, better: "high" },
      { label: "Rebounds", value: (s) => s.reb, show: num, better: "high" },
      { label: "Assists", value: (s) => s.ast, show: num, better: "high" },
      { label: "Steals", value: (s) => s.stl, show: num, better: "high" },
      { label: "Blocks", value: (s) => s.blk, show: num, better: "high" },
      { label: "Turnovers", value: (s) => s.tov, show: num, better: "low" },
    ],
  },
  {
    title: "Shooting",
    rows: [
      { label: "Field goal %", value: (s) => s.fgPct, show: pct, better: "high" },
      { label: "3-point %", value: (s) => s.fg3Pct, show: pct, better: "high" },
      { label: "3-pointers made", value: (s) => s.fg3m, show: num, better: "high" },
      { label: "Free throw %", value: (s) => s.ftPct, show: pct, better: "high" },
      { label: "True shooting %", value: (s) => s.tsPct, show: pct, better: "high" },
    ],
  },
  {
    title: "Role and impact",
    rows: [
      { label: "Usage %", value: (s) => s.usgPct, show: pct },
      { label: "Assist %", value: (s) => s.astPct, show: pct, better: "high" },
      { label: "Plus/minus", value: (s) => s.plusMinus, show: signed, better: "high" },
      { label: "Net rating", value: (s) => s.netRating, show: signed, better: "high" },
    ],
  },
];

type PctKey = keyof NonNullable<Profile["percentiles"]>["values"];
const PCT_ROWS: [PctKey, string][] = [
  ["pts", "Points"],
  ["reb", "Rebounds"],
  ["ast", "Assists"],
  ["stl", "Steals"],
  ["blk", "Blocks"],
  ["tsPct", "True shooting %"],
  ["fg3Pct", "3-point %"],
  ["tov", "Turnovers (fewer is better)"],
  ["netRating", "Net rating"],
];

function ComparePage() {
  useTitle("Compare");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const ids = parseIds(search.ids);
  const seasonType: SeasonType = search.seasonType ?? "Regular Season";
  const filter = { season: search.season, seasonType };
  const [q, setQ] = useState("");
  const meta = useQuery(metaQuery());
  const profiles = useQueries({ queries: ids.map((id) => profileQuery(id, filter)) });

  const setSearch = (patch: Partial<Search>) =>
    navigate({ search: (s) => ({ ...s, ...patch }), replace: true });
  const setIds = (next: number[]) => setSearch({ ids: next.length ? next.join(",") : undefined });

  const seasons = [...new Set(meta.data?.seasons.map((s) => s.season) ?? [])];
  const season = search.season ?? seasons[0];
  const loaded = profiles.map((p) => p.data);
  const ready = ids.length >= 2 && loaded.every(Boolean);
  const players = loaded.filter((p): p is Profile => Boolean(p));
  const error = profiles.find((p) => p.error)?.error;

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div>
        <h1 className="headline-medium">Compare players</h1>
        <p className="body-medium mt-1 text-on-surface-variant">
          Pick 2 or 3 players to see their season side by side.
        </p>
      </div>

      {ids.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Chosen players">
          {ids.map((id, i) => {
            const name = loaded[i]?.player.name ?? `Player ${id}`;
            return (
              <InputChip
                key={id}
                removeLabel={`Remove ${name}`}
                onRemove={() => setIds(ids.filter((x) => x !== id))}
                leading={
                  <span className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2.5 rounded-full"
                      style={{ background: COLORS[i] }}
                    />
                    <PlayerAvatar playerId={id} size={24} />
                  </span>
                }
              >
                {name}
              </InputChip>
            );
          })}
        </div>
      )}

      {ids.length < 3 && (
        <PlayerSearch
          value={q}
          onChange={setQ}
          exclude={ids}
          placeholder={ids.length ? "Add another player" : "Search a player to compare"}
          onPick={(p) => setIds([...ids, p.playerId])}
        />
      )}

      {season && (
        <div className="flex flex-wrap items-center gap-3">
          <SelectField
            label="Season"
            value={season}
            options={seasons.map((s) => ({ value: s, label: s }))}
            onChange={(s) => setSearch({ season: s })}
          />
          <SegmentedButton
            label="Season type"
            value={seasonType}
            options={[
              { value: "Regular Season", label: "Regular season" },
              { value: "Playoffs", label: "Playoffs" },
            ]}
            onChange={(v) => setSearch({ seasonType: v === "Playoffs" ? v : undefined })}
          />
        </div>
      )}

      {error ? <ErrorState error={error} /> : null}
      {ids.length < 2 ? (
        <EmptyState
          icon="compare"
          title={ids.length ? "Add one more player" : "No players yet"}
          body="Search above and pick at least 2 players. You can compare up to 3."
        />
      ) : !ready ? (
        <LinearProgress />
      ) : (
        <>
          <SideBySide players={players} />
          <Rankings players={players} />
        </>
      )}
    </div>
  );
}

function PlayerHeader({ p, i }: { p: Profile; i: number }) {
  return (
    <Link
      to="/players/$playerId"
      params={{ playerId: String(p.player.playerId) }}
      className="flex flex-col items-end gap-1 text-right hover:underline"
    >
      <PlayerAvatar playerId={p.player.playerId} size={40} />
      <span className="title-small flex items-center gap-1.5 text-on-surface">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: COLORS[i] }}
        />
        {p.player.name}
      </span>
    </Link>
  );
}

/** Index of the best value in a row, or -1 when there is no clear best (ties, missing). */
function bestIndex(values: (number | null)[], better: "high" | "low" | undefined) {
  if (!better) return -1;
  const present = values.filter((v): v is number => v !== null);
  if (present.length < 2) return -1;
  const best = better === "high" ? Math.max(...present) : Math.min(...present);
  const winners = values.filter((v) => v === best).length;
  return winners === 1 ? values.indexOf(best) : -1;
}

function SideBySide({ players }: { players: Profile[] }) {
  const first = players[0];
  const typeLabel = first?.seasonType === "Playoffs" ? "playoffs" : "regular season";
  return (
    <Card
      title="Side by side"
      subtitle={`${first?.season ?? ""} ${typeLabel}. The best value in each row is highlighted.`}
    >
      <div className="overflow-x-auto">
        <table className="body-medium w-full border-collapse">
          <caption className="sr-only">Season stats side by side</caption>
          <thead>
            <tr className="border-b border-outline-variant">
              <th scope="col" className="w-1/3" />
              {players.map((p, i) => (
                <th key={p.player.playerId} scope="col" className="px-3 pb-3 align-bottom">
                  <PlayerHeader p={p} i={i} />
                </th>
              ))}
            </tr>
          </thead>
          {ROWS.map((group) => (
            <tbody key={group.title}>
              <tr>
                <th
                  scope="rowgroup"
                  colSpan={players.length + 1}
                  className="title-small pt-4 pb-1 text-left text-on-surface-variant"
                >
                  {group.title}
                </th>
              </tr>
              {group.rows.map((row) => {
                const values = players.map((p) => (p.stats ? row.value(p.stats) : null));
                const best = bestIndex(values, row.better);
                return (
                  <tr key={row.label} className="border-b border-outline-variant last:border-0">
                    <th
                      scope="row"
                      className="h-11 pr-3 text-left font-normal text-on-surface-variant"
                    >
                      {row.label}
                    </th>
                    {values.map((v, i) => (
                      <td
                        key={players[i]?.player.playerId}
                        className="tabular px-3 text-right whitespace-nowrap"
                      >
                        {players[i]?.stats ? (
                          <span
                            className={
                              i === best
                                ? "rounded-xs bg-secondary-container px-2 py-0.5 font-medium text-on-secondary-container"
                                : ""
                            }
                          >
                            {row.show(v)}
                          </span>
                        ) : (
                          DASH
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      {players.some((p) => !p.stats) && (
        <p className="body-small mt-3 text-on-surface-variant">
          “—”: no games for that player in this season and season type.
        </p>
      )}
    </Card>
  );
}

/** Percentile bars: one thin bar per player for each stat, value printed beside it. */
function Rankings({ players }: { players: Profile[] }) {
  const ranked = players.filter((p) => p.percentiles?.qualified);
  return (
    <Card
      title="How they rank"
      subtitle="Percentile (0–100, 100 = best) against players at the same position in the same season, with at least 10 games and 15 minutes a game."
    >
      <ul
        className="body-small mb-4 flex flex-wrap gap-4 text-on-surface-variant"
        aria-label="Legend"
      >
        {players.map((p, i) => (
          <li key={p.player.playerId} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-4 rounded-full" style={{ background: COLORS[i] }} />
            {p.player.name}
            {p.percentiles && ` (vs ${GROUP_LABEL[p.percentiles.group]})`}
            {!p.percentiles?.qualified && " — not ranked: too few games or minutes"}
          </li>
        ))}
      </ul>
      {ranked.length === 0 ? (
        <p className="body-medium text-on-surface-variant">
          No player here has enough games to rank.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
          {PCT_ROWS.map(([key, label]) => (
            <div key={key}>
              <p className="body-medium mb-1 text-on-surface-variant">{label}</p>
              <div className="flex flex-col gap-1">
                {players.map((p, i) => {
                  const v = p.percentiles?.qualified ? (p.percentiles.values[key] ?? null) : null;
                  return (
                    <div
                      key={p.player.playerId}
                      className="grid grid-cols-[1fr_2.5rem] items-center gap-3"
                      title={`${p.player.name}: ${v ?? DASH}`}
                    >
                      <div className="h-2 rounded-full bg-surface-container-highest">
                        {v !== null && (
                          <div
                            className="h-2 rounded-full"
                            style={{ width: `${Math.max(2, v)}%`, background: COLORS[i] }}
                          />
                        )}
                      </div>
                      <span className="label-large tabular text-right">
                        <span className="sr-only">{p.player.name}: </span>
                        {v ?? DASH}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="body-small mt-4 text-on-surface-variant">
        Each player is ranked against their own position, so a guard’s 90 and a center’s 90 are not
        the same number of rebounds. Use the table above for the raw numbers.
      </p>
    </Card>
  );
}
