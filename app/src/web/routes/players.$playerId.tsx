import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Icon } from "../components/Icon.tsx";
import {
  EmptyState,
  ErrorState,
  LinearProgress,
  SegmentedButton,
  SelectField,
  StatTile,
  Tabs,
} from "../components/m3.tsx";
import { PlayerAvatar } from "../components/PlayerAvatar.tsx";
import { GamesTab } from "../components/player/GamesTab.tsx";
import { ImpactTab } from "../components/player/ImpactTab.tsx";
import { OverviewTab } from "../components/player/OverviewTab.tsx";
import { ShootingTab } from "../components/player/ShootingTab.tsx";
import { GROUP_LABEL, num, pct, type SeasonType } from "../lib/format.ts";
import { profileQuery } from "../lib/queries.ts";
import { useTitle } from "../lib/useTitle.ts";

const TABS = [
  { value: "overview", label: "Overview" },
  { value: "shooting", label: "Shooting" },
  { value: "games", label: "Games" },
  { value: "impact", label: "Impact" },
] as const;
type Tab = (typeof TABS)[number]["value"];

type Search = { season?: string; seasonType?: "Playoffs"; tab?: Exclude<Tab, "overview"> };

export const Route = createFileRoute("/players/$playerId")({
  // Only non-default values go in the URL, so links stay short: /players/123?tab=games
  validateSearch: (s: Record<string, unknown>): Search => ({
    ...(typeof s.season === "string" && /^\d{4}-\d{2}$/.test(s.season) ? { season: s.season } : {}),
    ...(s.seasonType === "Playoffs" ? { seasonType: "Playoffs" as const } : {}),
    ...(TABS.some((t) => t.value === s.tab && t.value !== "overview")
      ? { tab: s.tab as Search["tab"] }
      : {}),
  }),
  loaderDeps: ({ search }) => ({ season: search.season, seasonType: search.seasonType }),
  // Prefetch on hover/navigation; the page reads the same query from the cache.
  loader: ({ context, params, deps }) => {
    void context.queryClient.prefetchQuery(
      profileQuery(Number(params.playerId), {
        season: deps.season,
        seasonType: deps.seasonType ?? "Regular Season",
      }),
    );
  },
  component: PlayerPage,
});

function PlayerPage() {
  const playerId = Number(Route.useParams().playerId);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const seasonType: SeasonType = search.seasonType ?? "Regular Season";
  const tab: Tab = search.tab ?? "overview";
  const filter = { season: search.season, seasonType };
  const profile = useQuery(profileQuery(playerId, filter));
  const data = profile.data;
  useTitle(data?.player.name);

  const played = [...new Set(data?.seasonsPlayed.map((s) => s.season))].sort().reverse();
  const hasPlayoffs = (season: string) =>
    data?.seasonsPlayed.some((s) => s.season === season && s.seasonType === "Playoffs") ?? false;

  // No games in the newest season (e.g. a retired player): jump to their latest season.
  const latestPlayed = played[0];
  useEffect(() => {
    if (!search.season && data && !data.stats && latestPlayed && latestPlayed !== data.season) {
      navigate({ search: (s) => ({ ...s, season: latestPlayed }), replace: true });
    }
  }, [search.season, data, latestPlayed, navigate]);

  if (!Number.isInteger(playerId) || playerId <= 0) {
    return <EmptyState icon="person" title="Player not found" body="This link is not valid." />;
  }
  if (profile.error && !data) {
    return (
      <div className="pt-4">
        <ErrorState error={profile.error} />
        <Link to="/players" className="label-large mt-4 inline-block text-primary">
          Search players
        </Link>
      </div>
    );
  }
  if (!data) return <LinearProgress />;

  const { player, stats, percentiles } = data;
  const season = data.season;
  const bio = [
    player.teamName
      ? `${player.teamAbbr} · ${player.teamName}`
      : player.isActive
        ? null
        : "Former player",
    player.position,
    player.height,
    player.weight ? `${player.weight} lb` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const rank = (v: number | null | undefined) =>
    v === null || v === undefined || !percentiles?.qualified
      ? undefined
      : `Higher than ${v}% of ${GROUP_LABEL[percentiles.group]}`;

  const setSearch = (patch: Partial<Search>) =>
    navigate({ search: (s) => ({ ...s, ...patch }), replace: true });

  return (
    <div className="flex flex-col gap-4 pt-2">
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <PlayerAvatar playerId={player.playerId} size={72} />
          <div className="min-w-0">
            <h1 className="headline-medium truncate">{player.name}</h1>
            {bio && <p className="body-medium text-on-surface-variant">{bio}</p>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/compare"
            search={{ ids: String(playerId) }}
            className="state-layer label-large inline-flex h-10 items-center gap-2 rounded-full bg-secondary-container px-4 text-on-secondary-container"
          >
            <Icon name="compare" size={18} /> Compare
          </Link>
          <Link
            to="/model"
            search={{ player: playerId }}
            className="state-layer label-large inline-flex h-10 items-center gap-2 rounded-full bg-secondary-container px-4 text-on-secondary-container"
          >
            <Icon name="analytics" size={18} /> Vs model
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {played.length > 0 && (
            <SelectField
              label="Season"
              value={season}
              options={(played.includes(season) ? played : [season, ...played]).map((s) => ({
                value: s,
                label: s,
              }))}
              onChange={(s) =>
                setSearch({ season: s, seasonType: hasPlayoffs(s) ? search.seasonType : undefined })
              }
            />
          )}
          {hasPlayoffs(season) && (
            <SegmentedButton
              label="Season type"
              value={seasonType}
              options={[
                { value: "Regular Season", label: "Regular season" },
                { value: "Playoffs", label: "Playoffs" },
              ]}
              onChange={(v) => setSearch({ seasonType: v === "Playoffs" ? v : undefined })}
            />
          )}
        </div>
      </header>

      {profile.isFetching && <LinearProgress />}

      {!stats ? (
        <EmptyState
          icon="info"
          title={`No ${seasonType === "Playoffs" ? "playoff" : "regular season"} games in ${season}`}
          body={
            played.length
              ? "Pick another season above."
              : "This player has no games in the downloaded seasons."
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile
              label="Points"
              value={num(stats.pts)}
              detail={rank(percentiles?.values.pts)}
            />
            <StatTile
              label="Rebounds"
              value={num(stats.reb)}
              detail={rank(percentiles?.values.reb)}
            />
            <StatTile
              label="Assists"
              value={num(stats.ast)}
              detail={rank(percentiles?.values.ast)}
            />
            <StatTile
              label="True shooting"
              value={pct(stats.tsPct)}
              detail={rank(percentiles?.values.tsPct)}
            />
          </div>
          <p className="body-small -mt-1 text-on-surface-variant">
            Per game, {stats.gp} games in the {season}{" "}
            {seasonType === "Playoffs" ? "playoffs" : "regular season"}.
          </p>

          <Tabs
            tabs={[...TABS]}
            value={tab}
            onChange={(t) => setSearch({ tab: t === "overview" ? undefined : t })}
          />
          <div role="tabpanel" aria-label={TABS.find((t) => t.value === tab)?.label}>
            {tab === "overview" && <OverviewTab profile={data} />}
            {tab === "shooting" && <ShootingTab playerId={playerId} filter={filter} />}
            {tab === "games" && <GamesTab playerId={playerId} filter={filter} />}
            {tab === "impact" && (
              <ImpactTab playerId={playerId} season={search.season} seasonType={seasonType} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
