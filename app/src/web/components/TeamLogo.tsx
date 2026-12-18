import { useState } from "react";

/**
 * Team logo, loaded by the browser from NBA.com's public image CDN (like player
 * photos). Falls back to the team's abbreviation in a circle if it fails or offline.
 */
export function TeamLogo({
  teamId,
  abbr,
  size = 32,
}: {
  teamId: number;
  abbr: string;
  size?: number;
}) {
  const [failedId, setFailedId] = useState<number | null>(null);
  if (failedId === teamId) {
    return (
      <span
        aria-hidden="true"
        className="label-small inline-flex shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-on-surface-variant"
        style={{ width: size, height: size }}
      >
        {abbr}
      </span>
    );
  }
  return (
    <img
      src={`https://cdn.nba.com/logos/nba/${teamId}/primary/L/logo.svg`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailedId(teamId)}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}
