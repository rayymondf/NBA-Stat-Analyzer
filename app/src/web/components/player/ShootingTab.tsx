import { useQuery } from "@tanstack/react-query";
import { bucketLabel, pct, signed, ZONE_ORDER, zoneLabel } from "../../lib/format.ts";
import { type SeasonFilter, type Shooting, shootingQuery } from "../../lib/queries.ts";
import { ShotChart } from "../charts/ShotChart.tsx";
import { Card, type Column, DataTable, EmptyState, ErrorState, LinearProgress } from "../m3.tsx";

/** Fewer attempts than this: the percentage can swing a lot, so it is greyed out. */
const SMALL_SAMPLE = 20;

/** Difference from league in percentage points, coloured only when the sample is not tiny. */
function VsLeague({ fg, league, n }: { fg: number | null; league: number | null; n: number }) {
  if (fg === null || league === null) return <span>—</span>;
  const diff = (fg - league) * 100;
  const tone =
    n < SMALL_SAMPLE || Math.abs(diff) < 1 ? "" : diff > 0 ? "text-primary" : "text-error";
  return <span className={tone}>{signed(diff)}</span>;
}

type Zone = Shooting["zones"][number];
const ZONE_COLUMNS: Column<Zone>[] = [
  { key: "zone", header: "Zone", cell: (z) => zoneLabel(z.zone) },
  {
    key: "fga",
    header: "Shots",
    title: "Attempts (share of all shots)",
    align: "right",
    cell: (z) => `${z.fga} (${pct(z.share, 0)})`,
  },
  {
    key: "fg",
    header: "FG%",
    align: "right",
    cell: (z) => (
      <span className={z.fga < SMALL_SAMPLE ? "text-on-surface-variant" : ""}>{pct(z.fgPct)}</span>
    ),
  },
  { key: "lg", header: "League", align: "right", cell: (z) => pct(z.leagueFgPct) },
  {
    key: "diff",
    header: "Vs league",
    title: "Percentage points above (+) or below (−) the league in this zone",
    align: "right",
    cell: (z) => <VsLeague fg={z.fgPct} league={z.leagueFgPct} n={z.fga} />,
  },
];

type Split = Shooting["splits"][number];
const splitColumns = (split: string): Column<Split>[] => [
  {
    key: "bucket",
    header: split === "defender" ? "Closest defender" : "Shot clock",
    cell: (r) => bucketLabel(split, r.bucket),
  },
  {
    key: "fga",
    header: "Share",
    title: "Share of the player's shots",
    align: "right",
    cell: (r) => pct(r.freq, 0),
  },
  { key: "fg", header: "FG%", align: "right", cell: (r) => pct(r.fgPct) },
  { key: "lg", header: "League", align: "right", cell: (r) => pct(r.leagueFgPct) },
  {
    key: "diff",
    header: "Vs league",
    align: "right",
    cell: (r) => <VsLeague fg={r.fgPct} league={r.leagueFgPct} n={r.fga} />,
  },
];

const SPLIT_ORDER: Record<string, string[]> = {
  defender: ["0-2 Feet - Very Tight", "2-4 Feet - Tight", "4-6 Feet - Open", "6+ Feet - Wide Open"],
  shot_clock: [
    "24-22",
    "22-18 Very Early",
    "18-15 Early",
    "15-7 Average",
    "7-4 Late",
    "4-0 Very Late",
  ],
};

export function ShootingTab({ playerId, filter }: { playerId: number; filter: SeasonFilter }) {
  const q = useQuery(shootingQuery(playerId, filter));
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
  const { shots, zones, splits } = q.data;
  if (shots.length === 0) {
    return (
      <EmptyState
        icon="basketball"
        title="No shots recorded"
        body="NBA.com has no shot locations for this player and season."
      />
    );
  }

  const sortedZones = [...zones].sort(
    (a, b) => ZONE_ORDER.indexOf(a.zone) - ZONE_ORDER.indexOf(b.zone),
  );
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card
          title="Shot chart"
          subtitle="Every field goal attempt this season. The hoop is at the top."
        >
          <ShotChart shots={shots} label="Shot chart" />
        </Card>
        <Card
          title="By zone"
          subtitle="Field goal % in each area of the court, compared with the whole league."
        >
          <DataTable
            caption="Shooting by zone"
            columns={ZONE_COLUMNS}
            rows={sortedZones}
            rowKey={(z) => z.zone}
          />
          <p className="body-small mt-3 text-on-surface-variant">
            “Vs league” is in percentage points: +5.0 means 5 more makes per 100 shots than the
            league average from that zone. Zones with fewer than {SMALL_SAMPLE} shots are greyed out
            because a few makes can change them a lot.
          </p>
        </Card>
      </div>
      {filter.seasonType === "Playoffs" ? (
        <p className="body-small text-on-surface-variant">
          Defender distance and shot clock data are only available for the regular season.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {(["defender", "shot_clock"] as const).map((split) => {
            const order = SPLIT_ORDER[split] ?? [];
            const rows = splits
              .filter((r) => r.split === split)
              .sort((a, b) => order.indexOf(a.bucket) - order.indexOf(b.bucket));
            return (
              <Card
                key={split}
                title={split === "defender" ? "By closest defender" : "By shot clock"}
                subtitle={
                  split === "defender"
                    ? "How far the nearest defender was when the shot went up (NBA tracking)."
                    : "Seconds left on the 24-second shot clock (NBA tracking)."
                }
              >
                {rows.length ? (
                  <DataTable
                    caption={split}
                    columns={splitColumns(split)}
                    rows={rows}
                    rowKey={(r) => r.bucket}
                  />
                ) : (
                  <p className="body-medium text-on-surface-variant">
                    No tracking data for this season.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
