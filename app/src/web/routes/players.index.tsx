import { createFileRoute } from "@tanstack/react-router";
import { PlayerSearch } from "../components/PlayerSearch.tsx";
import { useTitle } from "../lib/useTitle.ts";

export const Route = createFileRoute("/players/")({
  validateSearch: (s: Record<string, unknown>): { q?: string } =>
    typeof s.q === "string" && s.q ? { q: s.q } : {},
  component: PlayersPage,
});

function PlayersPage() {
  useTitle("Players");
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="flex flex-col gap-6 pt-2">
      <div>
        <h1 className="headline-medium">Players</h1>
        <p className="body-medium mt-1 text-on-surface-variant">
          Type part of a name. Accents are optional: “doncic” finds Dončić.
        </p>
      </div>
      <PlayerSearch
        value={q}
        autoFocus
        onChange={(v) => navigate({ search: v ? { q: v } : {}, replace: true })}
      />
    </div>
  );
}
