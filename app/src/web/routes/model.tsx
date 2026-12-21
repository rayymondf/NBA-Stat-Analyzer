import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { RangeChart, type RangeRow } from "../components/charts/RangeChart.tsx";
import { Icon } from "../components/Icon.tsx";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LinearProgress,
  SegmentedButton,
  SelectField,
  StatTile,
} from "../components/m3.tsx";
import { PlayerAvatar } from "../components/PlayerAvatar.tsx";
import { PlayerSearch } from "../components/PlayerSearch.tsx";
import { date, num, pct, type SeasonType, signed, ZONE_ORDER, zoneLabel } from "../lib/format.ts";
import { rangeStart, verdict } from "../lib/model.ts";
import { type ModelResult, modelQuery, type Profile, profileQuery } from "../lib/queries.ts";
import { useTitle } from "../lib/useTitle.ts";

type Search = { player?: number; season?: string; seasonType?: "Playoffs" };

export const Route = createFileRoute("/model")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const player = Number(s.player);
    return {
      ...(Number.isInteger(player) && player > 0 ? { player } : {}),
      ...(typeof s.season === "string" && /^\d{4}-\d{2}$/.test(s.season)
        ? { season: s.season }
        : {}),
      ...(s.seasonType === "Playoffs" ? { seasonType: "Playoffs" as const } : {}),
    };
  },
  component: ModelPage,
});

/** Zones with fewer shots than this are left out of the zone chart (the range would be huge). */
const MIN_ZONE_SHOTS = 20;

function ModelPage() {
  useTitle("Model");
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [q, setQ] = useState("");

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div>
        <h1 className="headline-medium">Player vs model</h1>
        <p className="body-medium mt-1 max-w-3xl text-on-surface-variant">
          Does a player make more of their shots than an average NBA shooter would, taking the exact
          same shots? The shot model estimates the chance of each shot going in from where and how
          it was taken.
        </p>
      </div>
      {search.player ? (
        <PlayerVsModel
          playerId={search.player}
          season={search.season}
          seasonType={search.seasonType ?? "Regular Season"}
        />
      ) : (
        <>
          <PlayerSearch
            value={q}
            onChange={setQ}
            autoFocus
            placeholder="Search a player"
            onPick={(p) => navigate({ search: { player: p.playerId } })}
          />
          <EmptyState
            icon="analytics"
            title="Pick a player"
            body="Search above to see how their shot-making compares with what the model expects."
          />
        </>
      )}
    </div>
  );
}

function PlayerVsModel({
  playerId,
  season,
  seasonType,
}: {
  playerId: number;
  season: string | undefined;
  seasonType: SeasonType;
}) {
  const navigate = Route.useNavigate();
  const filter = { season, seasonType };
  const profile = useQuery(profileQuery(playerId, filter));
  const result = useQuery(modelQuery(playerId, filter));
  const setSearch = (patch: Partial<Search>) =>
    navigate({ search: (s) => ({ ...s, ...patch }), replace: true });

  const p = profile.data;
  const played = [...new Set(p?.seasonsPlayed.map((s) => s.season))].sort().reverse();
  const shownSeason = p?.season ?? season;
  const hasPlayoffs = (s: string | undefined) =>
    p?.seasonsPlayed.some((x) => x.season === s && x.seasonType === "Playoffs") ?? false;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <PlayerAvatar playerId={playerId} size={56} />
        <div className="min-w-0 flex-1">
          <Link
            to="/players/$playerId"
            params={{ playerId: String(playerId) }}
            className="title-large hover:underline"
          >
            {p?.player.name ?? "…"}
          </Link>
          {p?.player.teamAbbr && (
            <p className="body-medium text-on-surface-variant">
              {[p.player.teamAbbr, p.player.position].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
        <Button variant="outlined" onClick={() => navigate({ search: {} })}>
          Change player
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {shownSeason && played.length > 0 && (
          <SelectField
            label="Season"
            value={shownSeason}
            options={(played.includes(shownSeason) ? played : [shownSeason, ...played]).map(
              (s) => ({ value: s, label: s }),
            )}
            onChange={(s) =>
              setSearch({
                season: s,
                seasonType: seasonType === "Playoffs" && hasPlayoffs(s) ? "Playoffs" : undefined,
              })
            }
          />
        )}
        {hasPlayoffs(shownSeason) && (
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
      {(profile.isFetching || result.isFetching) && <LinearProgress />}
      {profile.error ? <ErrorState error={profile.error} /> : null}
      {result.error ? <ErrorState error={result.error} /> : null}
      {p && result.data && <Results profile={p} result={result.data} />}
    </>
  );
}

function Results({ profile, result }: { profile: Profile; result: ModelResult }) {
  const name = profile.player.name;
  const o = result.overall;
  const typeLabel = result.seasonType === "Playoffs" ? "playoffs" : "regular season";
  if (!o) {
    return (
      <EmptyState
        icon="info"
        title={`No scored shots in the ${result.season} ${typeLabel}`}
        body="Pick another season, or run refresh-data.bat if this season’s games are missing."
      />
    );
  }

  const v = verdict(o.ci95Pts);
  const zones = result.zones
    // A zone the league has no totals for comes back as just { zone }: skip it.
    .flatMap(({ zone, shots, adjustedPts, ci95Pts }) =>
      shots !== undefined && adjustedPts !== undefined && ci95Pts !== undefined
        ? [{ zone, shots, adjustedPts, ci95Pts }]
        : [],
    )
    .sort((a, b) => ZONE_ORDER.indexOf(a.zone) - ZONE_ORDER.indexOf(b.zone));
  const shownZones = zones.filter((z) => z.shots >= MIN_ZONE_SHOTS);
  const hiddenZones = zones.filter((z) => z.shots < MIN_ZONE_SHOTS);
  const zoneRows: RangeRow[] = shownZones.map((z) => ({
    key: z.zone,
    label: zoneLabel(z.zone),
    sub: `${z.shots} shots`,
    value: z.adjustedPts,
    lo: z.ci95Pts[0],
    hi: z.ci95Pts[1],
  }));

  return (
    <>
      <Card variant="filled">
        <p className="label-large text-on-surface-variant">
          {result.season} {typeLabel} · {o.shots} shots
        </p>
        <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
          <p className="display-small tabular">{signed(o.adjustedPts)}</p>
          <p className="body-large pb-1">
            makes per 100 shots compared with an average NBA shooter taking the same shots
          </p>
        </div>
        <p className="body-medium mt-2 text-on-surface-variant">
          95% range: {signed(o.ci95Pts[0])} to {signed(o.ci95Pts[1])}
        </p>
        <div className="mt-4 max-w-2xl">
          <RangeChart
            unit="makes per 100 shots"
            rows={[
              {
                key: "overall",
                label: "All shots",
                value: o.adjustedPts,
                lo: o.ci95Pts[0],
                hi: o.ci95Pts[1],
              },
            ]}
          />
        </div>
        <p className="body-large mt-4 flex items-start gap-2">
          <Icon
            name={v === "above" ? "trendingUp" : v === "below" ? "trendingDown" : "info"}
            className="mt-0.5"
          />
          <span>
            {v === "above" &&
              `${name} makes more shots than expected, and the whole range is above 0, so this is unlikely to be just luck.`}
            {v === "below" &&
              `${name} makes fewer shots than expected, and the whole range is below 0, so this is unlikely to be just luck.`}
            {v === "unclear" &&
              `The range includes 0, so these ${o.shots} shots can’t tell whether ${name} is better or worse than an average shooter on them.`}
          </span>
        </p>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Shots counted" value={String(o.shots)} />
        <StatTile label="Made" value={pct(o.actualFgPct)} detail="Actual field goal %" />
        <StatTile
          label="Expected"
          value={pct(o.expectedFgPct)}
          detail="Average shooter, same shots"
        />
        <StatTile
          label="League vs model"
          value={signed(o.leagueGapPts)}
          detail={`Whole league this ${typeLabel}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="By zone"
          subtitle="The same comparison in each area of the court, against the league in that zone."
        >
          {zoneRows.length ? (
            <RangeChart rows={zoneRows} unit="makes per 100 shots" />
          ) : (
            <p className="body-medium text-on-surface-variant">
              No zone has {MIN_ZONE_SHOTS} or more shots yet.
            </p>
          )}
          {hiddenZones.length > 0 && (
            <p className="body-small mt-3 text-on-surface-variant">
              Not shown (fewer than {MIN_ZONE_SHOTS} shots):{" "}
              {hiddenZones.map((z) => `${zoneLabel(z.zone)} (${z.shots})`).join(", ")}.
            </p>
          )}
        </Card>
        <Card title="How to read this">
          <div className="body-medium flex flex-col gap-3">
            <p>
              <strong className="font-medium">Example with these numbers.</strong> {name} made{" "}
              {pct(o.actualFgPct)} of {o.shots} shots. The model says an average NBA shooter taking
              exactly the same shots would make {pct(o.expectedFgPct)}. That is a gap of{" "}
              {signed(o.rawGapPts)} per 100 shots.
            </p>
            <p>
              The model is not perfect: across the whole league this {typeLabel}, players made{" "}
              {signed(o.leagueGapPts)} per 100 shots compared with its estimate. To be fair, that
              league gap is taken away: {signed(o.rawGapPts)} − ({signed(o.leagueGapPts)}) ≈{" "}
              <strong className="font-medium">{signed(o.adjustedPts)}</strong>. So 0 always means
              “exactly as good as the league on these shots”.
            </p>
            <p>
              The range shows how much luck alone could move the number. With few shots it is wide.
              If it crosses 0, we can’t tell better from worse yet.
            </p>
            <p className="text-on-surface-variant">
              The model only knows where and how each shot was taken. It doesn’t know how close the
              defender was or who the shooter is, so the number also includes anything else that
              makes a player’s shots easier or harder. Numbers are rounded.
            </p>
          </div>
        </Card>
      </div>

      <ModelInfo model={result.model} />
    </>
  );
}

function ModelInfo({ model: m }: { model: ModelResult["model"] }) {
  const testStart = rangeStart(m.testRange);
  return (
    <Card
      title="About the shot model"
      subtitle={`Version ${m.version}, trained ${date(m.trainedAt)}`}
    >
      <dl className="body-medium grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <dt className="label-medium text-on-surface-variant">Checked on</dt>
          <dd>
            {m.nTest.toLocaleString("en-US")} shots it never saw
            {testStart ? `, from ${date(testStart)}` : ""}
          </dd>
        </div>
        <div>
          <dt className="label-medium text-on-surface-variant">Error score (lower is better)</dt>
          <dd className="tabular">
            {num(m.brier, 4)} vs {num(m.baselineBrier, 4)} for a simple zone average
          </dd>
        </div>
        <div>
          <dt className="label-medium text-on-surface-variant">
            Ranking skill (0.5 = coin flip, 1 = perfect)
          </dt>
          <dd className="tabular">{num(m.auc, 3)}</dd>
        </div>
      </dl>
      {testStart && (
        <p className="body-small mt-3 text-on-surface-variant">
          Shots before {date(testStart)} were used to build the model, so for those games it
          describes the past rather than predicting it. Details: pipeline/MODEL_CARD.md.
        </p>
      )}
    </Card>
  );
}
