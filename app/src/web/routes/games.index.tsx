import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { GameCard } from "../components/GameCard.tsx";
import { EmptyState, ErrorState, IconButton, LinearProgress } from "../components/m3.tsx";
import { date as formatDate } from "../lib/format.ts";
import { gamesOnDateQuery } from "../lib/queries.ts";

export const Route = createFileRoute("/games/")({
  validateSearch: (s: Record<string, unknown>): { date?: string } =>
    typeof s.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.date) ? { date: s.date } : {},
  component: GamesPage,
});

function weekday(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { weekday: "long" });
}

function GamesPage() {
  const { date } = Route.useSearch();
  const navigate = Route.useNavigate();
  const day = useQuery(gamesOnDateQuery(date));
  const data = day.data;
  const go = (d: string | null) => d && navigate({ search: { date: d } });

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div>
        <h1 className="headline-medium">Games</h1>
        <p className="body-medium mt-1 text-on-surface-variant">
          Final scores from the downloaded data. Pick a game for its box score and shot charts.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <IconButton
          icon="chevronLeft"
          label="Earlier game day"
          disabled={!data?.prevDate}
          onClick={() => go(data?.prevDate ?? null)}
        />
        <p className="title-medium min-w-0 flex-1 text-center" aria-live="polite">
          {data?.date ? `${weekday(data.date)}, ${formatDate(data.date)}` : "…"}
        </p>
        <IconButton
          icon="chevronRight"
          label="Later game day"
          disabled={!data?.nextDate}
          onClick={() => go(data?.nextDate ?? null)}
        />
      </div>
      {day.isFetching && <LinearProgress />}
      {day.error ? <ErrorState error={day.error} /> : null}
      {data && data.games.length === 0 && (
        <EmptyState
          icon="calendar"
          title={data.date ? "No games on this day" : "No games yet"}
          body={
            data.date
              ? "Use the arrows to go to the nearest day with games."
              : "Run refresh-data.bat to download games."
          }
        />
      )}
      {data && data.games.length > 0 && (
        <>
          <p className="body-small text-on-surface-variant">
            {data.games.length} {data.games.length === 1 ? "game" : "games"}
          </p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.games.map((g) => (
              <li key={g.gameId}>
                <GameCard game={g} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
