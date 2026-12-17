import { useQuery } from "@tanstack/react-query";
import { num, type SeasonType, signed } from "../../lib/format.ts";
import { impactQuery } from "../../lib/queries.ts";
import { Card, EmptyState, ErrorState, LinearProgress, StatTile } from "../m3.tsx";

export function ImpactTab({
  playerId,
  season,
  seasonType,
}: {
  playerId: number;
  season: string | undefined;
  seasonType: SeasonType;
}) {
  const q = useQuery(impactQuery(playerId, season));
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
  if (q.data.length === 0) {
    return (
      <EmptyState
        icon="info"
        title="No on/off data"
        body="NBA.com has no on/off numbers for this player and season."
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 pt-4">
      <p className="body-medium max-w-3xl text-on-surface-variant">
        Net rating is the team’s points scored minus points allowed per 100 possessions. Comparing
        it with the player on and off the court hints at their impact, but it also depends on
        teammates and opponents.
        {seasonType === "Playoffs" && " These numbers are for the regular season only."}
      </p>
      {q.data.map((t) => {
        const tone =
          t.netDiff === null
            ? "neutral"
            : t.netDiff > 0
              ? "good"
              : t.netDiff < 0
                ? "bad"
                : "neutral";
        return (
          <Card
            key={t.teamId}
            title={q.data.length > 1 ? `With ${t.teamAbbr ?? "team"}` : "On and off the court"}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <StatTile
                label="Player on court"
                value={signed(t.on?.netRating)}
                detail={t.on ? `${num(t.on.min, 0)} minutes` : undefined}
              />
              <StatTile
                label="Player off court"
                value={signed(t.off?.netRating)}
                detail={t.off ? `${num(t.off.min, 0)} minutes` : undefined}
              />
              <StatTile
                label="Difference"
                value={signed(t.netDiff)}
                tone={tone}
                detail="Points per 100 possessions better (+) or worse (−) with the player on"
              />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
