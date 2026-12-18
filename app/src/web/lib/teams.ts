/** Team search for the Games page: matches abbreviation, city or nickname. */
export type TeamLike = { teamId: number; abbr: string; city: string; name: string };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Teams matching what was typed. "lakers", "LAL", "los angeles" and "boston" all work;
 * every word typed must match the start of a word in the team's abbreviation, city or name.
 */
export function matchTeams<T extends TeamLike>(teams: T[], query: string): T[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return teams.filter((t) => {
    const parts = norm(`${t.abbr} ${t.city} ${t.name}`).split(/\s+/);
    return words.every((w) => parts.some((p) => p.startsWith(w)));
  });
}
