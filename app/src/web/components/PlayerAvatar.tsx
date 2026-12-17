import { useState } from "react";
import { Icon } from "./Icon.tsx";

/**
 * Player headshot. The browser loads it from NBA.com's public image CDN (the
 * server itself never calls NBA.com). If the image is missing or the computer
 * is offline, a person icon is shown instead.
 */
export function PlayerAvatar({ playerId, size = 40 }: { playerId: number; size?: number }) {
  const [failedId, setFailedId] = useState<number | null>(null);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-container text-on-primary-container"
      style={{ width: size, height: size }}
    >
      <Icon name="person" size={Math.round(size * 0.55)} />
      {failedId !== playerId && (
        <img
          src={`https://cdn.nba.com/headshots/nba/latest/260x190/${playerId}.png`}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedId(playerId)}
          className="absolute inset-0 size-full bg-primary-container object-cover object-top"
        />
      )}
    </span>
  );
}
