import { useQuery } from "@tanstack/react-query";
import { searchQuery } from "../lib/queries.ts";
import { useDebounced } from "../lib/useDebounced.ts";
import { Icon } from "./Icon.tsx";
import { ErrorState, LinearProgress, ListItemLink, SearchBar } from "./m3.tsx";
import { PlayerAvatar } from "./PlayerAvatar.tsx";

/** Search box with live results; each result links to the player's page. */
export function PlayerSearch({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const q = useDebounced(value.trim());
  const results = useQuery(searchQuery(q));
  const showResults = q.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <SearchBar
        label="Search players"
        placeholder="Search players, e.g. Doncic"
        value={value}
        onChange={onChange}
        autoFocus={autoFocus}
      />
      {showResults && results.isFetching && <LinearProgress />}
      {showResults && results.error && <ErrorState error={results.error} />}
      {showResults && results.data && (
        <div className="overflow-hidden rounded-md bg-surface-container-low">
          {results.data.length === 0 ? (
            <p className="body-medium px-4 py-4 text-on-surface-variant">No players match “{q}”.</p>
          ) : (
            <ul aria-label="Search results">
              {results.data.map((p) => (
                <li key={p.playerId}>
                  <ListItemLink
                    to="/players/$playerId"
                    params={{ playerId: String(p.playerId) }}
                    headline={p.name}
                    supporting={[p.teamAbbr ?? (p.isActive ? null : "Former player"), p.position]
                      .filter(Boolean)
                      .join(" · ")}
                    leading={<PlayerAvatar playerId={p.playerId} />}
                    trailing={<Icon name="chevronRight" className="text-on-surface-variant" />}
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
