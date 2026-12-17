import { useQuery } from "@tanstack/react-query";
import { searchQuery } from "../lib/queries.ts";
import { useDebounced } from "../lib/useDebounced.ts";
import { Icon } from "./Icon.tsx";
import { ErrorState, LinearProgress, ListItem, ListItemLink, SearchBar } from "./m3.tsx";
import { PlayerAvatar } from "./PlayerAvatar.tsx";

export type PickedPlayer = { playerId: number; name: string };

/**
 * Search box with live results. By default each result links to the player's
 * page; with `onPick` the results become buttons (used by Compare and Model).
 */
export function PlayerSearch({
  value,
  onChange,
  autoFocus,
  onPick,
  exclude = [],
  placeholder = "Search players, e.g. Doncic",
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  onPick?: (p: PickedPlayer) => void;
  exclude?: number[];
  placeholder?: string;
}) {
  const q = useDebounced(value.trim());
  const results = useQuery(searchQuery(q));
  const showResults = q.length > 0;
  const list = results.data?.filter((p) => !exclude.includes(p.playerId));

  return (
    <div className="flex flex-col gap-2">
      <SearchBar
        label="Search players"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        autoFocus={autoFocus}
      />
      {showResults && results.isFetching && <LinearProgress />}
      {showResults && results.error && <ErrorState error={results.error} />}
      {showResults && list && (
        <div className="overflow-hidden rounded-md bg-surface-container-low">
          {list.length === 0 ? (
            <p className="body-medium px-4 py-4 text-on-surface-variant">No players match “{q}”.</p>
          ) : (
            <ul aria-label="Search results">
              {list.map((p) => {
                const supporting = [p.teamAbbr ?? (p.isActive ? null : "Former player"), p.position]
                  .filter(Boolean)
                  .join(" · ");
                const leading = <PlayerAvatar playerId={p.playerId} />;
                return (
                  <li key={p.playerId}>
                    {onPick ? (
                      <ListItem
                        headline={p.name}
                        supporting={supporting}
                        leading={leading}
                        trailing={<Icon name="add" className="text-on-surface-variant" />}
                        onClick={() => {
                          onPick({ playerId: p.playerId, name: p.name });
                          onChange("");
                        }}
                      />
                    ) : (
                      <ListItemLink
                        to="/players/$playerId"
                        params={{ playerId: String(p.playerId) }}
                        headline={p.name}
                        supporting={supporting}
                        leading={leading}
                        trailing={<Icon name="chevronRight" className="text-on-surface-variant" />}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
