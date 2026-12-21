import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { GameCard } from "../components/GameCard.tsx";
import { Icon } from "../components/Icon.tsx";
import {
  Button,
  EmptyState,
  ErrorState,
  InputChip,
  LinearProgress,
  ListItem,
  SearchBar,
  SegmentedButton,
  SelectField,
} from "../components/m3.tsx";
import { TeamLogo } from "../components/TeamLogo.tsx";
import {
  addDays,
  dayLabel,
  daysSince,
  localGameDate,
  localIsoDate,
  type SeasonType,
  viewerTimeZone,
} from "../lib/format.ts";
import {
  metaQuery,
  type ScheduledGame,
  scheduleQuery,
  type Team,
  teamsQuery,
} from "../lib/queries.ts";
import { matchTeams } from "../lib/teams.ts";
import { useTitle } from "../lib/useTitle.ts";

type Search = {
  teams?: string;
  status?: "upcoming" | "final";
  from?: string;
  to?: string;
  seasonType?: SeasonType;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const Route = createFileRoute("/games/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const teams =
      typeof s.teams === "string"
        ? s.teams
            .split(",")
            .map((t) => t.trim().toUpperCase())
            .filter((t) => /^[A-Z]{2,4}$/.test(t))
            .slice(0, 2)
            .join(",")
        : "";
    return {
      ...(teams ? { teams } : {}),
      ...(s.status === "upcoming" || s.status === "final" ? { status: s.status } : {}),
      ...(typeof s.from === "string" && ISO.test(s.from) ? { from: s.from } : {}),
      ...(typeof s.to === "string" && ISO.test(s.to) ? { to: s.to } : {}),
      ...(s.seasonType === "Playoffs" || s.seasonType === "Regular Season"
        ? { seasonType: s.seasonType }
        : {}),
    };
  },
  component: GamesPage,
});

const PAGE = 24;

/** Date-range presets, worked out from today's date. */
function presets(today: string) {
  return [
    { value: "any", label: "Any time", from: undefined, to: undefined },
    { value: "next7", label: "Next 7 days", from: today, to: addDays(today, 6) },
    { value: "last7", label: "Last 7 days", from: addDays(today, -6), to: today },
    { value: "last30", label: "Last 30 days", from: addDays(today, -29), to: today },
    { value: "custom", label: "Custom dates", from: undefined, to: undefined },
  ] as const;
}

function GamesPage() {
  useTitle("Games");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = localIsoDate(new Date());
  const teams = useQuery(teamsQuery());
  const [customOpen, setCustomOpen] = useState(false);

  const set = (patch: Partial<Search>) =>
    navigate({ search: (s) => ({ ...s, ...patch }), replace: true });
  const teamList: Team[] = teams.data ?? [];
  const abbrs: string[] = search.teams ? search.teams.split(",") : [];
  const chosen: Team[] = abbrs.flatMap((abbr) => teamList.filter((t) => t.abbr === abbr));
  const setTeams = (list: string[]) => set({ teams: list.length ? list.join(",") : undefined });

  const ranges = presets(today);
  const range =
    ranges.find((r) => r.value !== "custom" && r.from === search.from && r.to === search.to)
      ?.value ?? "custom";
  const showCustom = customOpen || range === "custom";
  const filtered = Boolean(
    search.teams || search.status || search.from || search.to || search.seasonType,
  );

  const base = {
    teams: search.teams,
    from: search.from,
    to: search.to,
    seasonType: search.seasonType,
  };
  const showUpcoming = search.status !== "final";
  const showFinished = search.status !== "upcoming";

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div>
        <h1 className="headline-medium">Games</h1>
        <p className="body-medium mt-1 text-on-surface-variant">
          Upcoming games and final scores. Search a team or use the filters to find a game.
        </p>
        <p className="body-small mt-1 text-on-surface-variant">
          Times and days are shown in your time zone: {viewerTimeZone()}.
        </p>
        <StaleNotice />
      </div>

      <TeamSearch
        teams={teamList}
        chosen={chosen}
        onAdd={(t) => setTeams([...chosen.map((c) => c.abbr), t.abbr])}
      />

      {chosen.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Chosen teams">
          {chosen.map((t) => (
            <InputChip
              key={t.abbr}
              removeLabel={`Remove ${t.city} ${t.name}`}
              onRemove={() => setTeams(chosen.filter((c) => c !== t).map((c) => c.abbr))}
              leading={<TeamLogo teamId={t.teamId} abbr={t.abbr} size={24} />}
            >
              {t.city} {t.name}
            </InputChip>
          ))}
          {chosen.length === 2 && (
            <span className="body-small text-on-surface-variant">Games between these teams</span>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Filters">
        <SegmentedButton
          label="Show"
          value={search.status ?? "all"}
          options={[
            { value: "all", label: "All" },
            { value: "upcoming", label: "Upcoming" },
            { value: "final", label: "Finished" },
          ]}
          onChange={(v) => set({ status: v === "all" ? undefined : v })}
        />
        <SelectField
          label="Dates"
          value={showCustom ? "custom" : range}
          options={ranges.map((r) => ({ value: r.value, label: r.label }))}
          onChange={(v) => {
            const r = ranges.find((x) => x.value === v);
            setCustomOpen(v === "custom");
            if (r && v !== "custom") set({ from: r.from, to: r.to });
          }}
        />
        <SelectField
          label="Season type"
          value={search.seasonType ?? "any"}
          options={[
            { value: "any", label: "Any" },
            { value: "Regular Season", label: "Regular season" },
            { value: "Playoffs", label: "Playoffs" },
          ]}
          onChange={(v) => set({ seasonType: v === "any" ? undefined : (v as SeasonType) })}
        />
        {filtered && (
          <Button
            variant="text"
            onClick={() => {
              setCustomOpen(false);
              navigate({ search: {}, replace: true });
            }}
          >
            Clear filters
          </Button>
        )}
      </div>

      {showCustom && (
        <div className="flex flex-wrap items-center gap-3">
          <DateField
            label="From"
            value={search.from}
            max={search.to}
            onChange={(v) => set({ from: v })}
          />
          <DateField
            label="To"
            value={search.to}
            min={search.from}
            onChange={(v) => set({ to: v })}
          />
        </div>
      )}

      <Results
        upcoming={showUpcoming ? { ...base, status: "upcoming" } : null}
        finished={showFinished ? { ...base, status: "final" } : null}
        today={today}
        onClear={() => {
          setCustomOpen(false);
          navigate({ search: {}, replace: true });
        }}
      />
    </div>
  );
}

/** Search box that suggests teams; picking one adds it as a filter (up to 2). */
function TeamSearch({
  teams,
  chosen,
  onAdd,
}: {
  teams: Team[];
  chosen: Team[];
  onAdd: (t: Team) => void;
}) {
  const [q, setQ] = useState("");
  const full = chosen.length >= 2;
  const matches = matchTeams(teams, q)
    .filter((t) => !chosen.includes(t))
    .slice(0, 6);
  return (
    <div className="flex flex-col gap-2">
      <SearchBar
        label="Search teams"
        placeholder={full ? "Remove a team to search another" : "Search teams, e.g. Lakers"}
        value={q}
        onChange={setQ}
      />
      {q.trim() && !full && (
        <div className="overflow-hidden rounded-md bg-surface-container-low">
          {matches.length === 0 ? (
            <p className="body-medium px-4 py-4 text-on-surface-variant">No team matches “{q}”.</p>
          ) : (
            <ul aria-label="Matching teams">
              {matches.map((t) => (
                <li key={t.teamId}>
                  <ListItem
                    headline={`${t.city} ${t.name}`}
                    supporting={t.abbr}
                    leading={<TeamLogo teamId={t.teamId} abbr={t.abbr} size={32} />}
                    trailing={<Icon name="add" className="text-on-surface-variant" />}
                    onClick={() => {
                      onAdd(t);
                      setQ("");
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function DateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value?: string;
  min?: string;
  max?: string;
  onChange: (v: string | undefined) => void;
}) {
  return (
    <label className="relative inline-flex h-10 items-center rounded-xs border border-outline focus-within:border-2 focus-within:border-primary">
      <span className="label-small absolute -top-2 left-3 bg-surface px-1 text-on-surface-variant">
        {label}
      </span>
      <input
        type="date"
        value={value ?? ""}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="body-large h-full bg-transparent px-3 text-on-surface outline-none"
      />
    </label>
  );
}

type SectionFilter = Omit<Parameters<typeof scheduleQuery>[0], "limit">;

function Results({
  upcoming,
  finished,
  today,
  onClear,
}: {
  upcoming: SectionFilter | null;
  finished: SectionFilter | null;
  today: string;
  onClear: () => void;
}) {
  const [upLimit, setUpLimit] = useState(PAGE);
  const [finLimit, setFinLimit] = useState(PAGE);
  // Queries always run (cheap, cached); a hidden section just isn't shown.
  const up = useQuery({
    ...scheduleQuery({ ...(upcoming ?? { status: "upcoming" }), limit: upLimit }),
    enabled: Boolean(upcoming),
  });
  const fin = useQuery({
    ...scheduleQuery({ ...(finished ?? { status: "final" }), limit: finLimit }),
    enabled: Boolean(finished),
  });

  const error = up.error ?? fin.error;
  if (error) return <ErrorState error={error} />;
  const loading = (upcoming && !up.data) || (finished && !fin.data);
  if (loading) return <LinearProgress />;

  const upTotal = upcoming ? (up.data?.total ?? 0) : 0;
  const finTotal = finished ? (fin.data?.total ?? 0) : 0;
  if (upTotal + finTotal === 0) {
    return (
      <EmptyState
        icon="event"
        title="No games match these filters"
        body="Try another team or date range, or clear the filters."
        action={
          <Button variant="tonal" onClick={onClear}>
            Clear filters
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {(up.isFetching || fin.isFetching) && <LinearProgress />}
      {upTotal > 0 && up.data && (
        <Section
          title="Upcoming"
          total={upTotal}
          games={up.data.games}
          today={today}
          onMore={() => setUpLimit((n) => n + PAGE)}
        />
      )}
      {finTotal > 0 && fin.data && (
        <Section
          title="Finished"
          total={finTotal}
          games={fin.data.games}
          today={today}
          onMore={() => setFinLimit((n) => n + PAGE)}
        />
      )}
    </div>
  );
}

/** Games grouped by day, with a "Show more" button when more are available. */
function Section({
  title,
  total,
  games,
  today,
  onMore,
}: {
  title: string;
  total: number;
  games: ScheduledGame[];
  today: string;
  onMore: () => void;
}) {
  // Group by the day in the viewer's time zone, keeping the list's order.
  const byDay = new Map<string, ScheduledGame[]>();
  for (const g of games) {
    const day = localGameDate(g);
    byDay.set(day, [...(byDay.get(day) ?? []), g]);
  }
  const days = [...byDay].map(([date, list]) => ({ date, games: list }));
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className="title-large">
        {title} <span className="body-medium text-on-surface-variant">({total})</span>
      </h2>
      {days.map((d) => (
        <div key={d.date} className="flex flex-col gap-2">
          <h3 className="title-small text-on-surface-variant">{dayLabel(d.date, today)}</h3>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.games.map((g) => (
              <li key={g.gameId}>
                <GameCard game={g} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {games.length < total && (
        <Button variant="outlined" className="self-center" onClick={onMore}>
          Show more ({total - games.length} left)
        </Button>
      )}
    </section>
  );
}

/** Tells the user when scores may be missing because the data is more than a day old. */
function StaleNotice() {
  const meta = useQuery(metaQuery());
  const days = daysSince(meta.data?.lastRefresh);
  if (days === null || days < 1) return null;
  return (
    <p className="body-medium mt-3 flex items-start gap-2 rounded-md bg-secondary-container p-3 text-on-secondary-container">
      <Icon name="info" size={20} />
      <span>
        Data last updated {days === 1 ? "yesterday" : `${days} days ago`}. Games played since then
        show &ldquo;result after next refresh&rdquo; until you run refresh-data.bat.
      </span>
    </p>
  );
}
